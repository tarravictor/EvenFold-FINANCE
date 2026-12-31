-- Icons people choose for group goals and settle-up payments, and a GCash number for paying each other.
-- Apply after 20261201000000_friends_groups.sql and 20261229000000_payment_proof.sql. One transaction, safe to run twice.
-- Privacy: a GCash number can be read by its owner, and one at a time by someone in the same group. It goes away with the account.
begin;

-- ---------- Icons ----------
alter table public.group_goals add column if not exists icon text check (icon ~ '^[a-z-]{2,24}$');
alter table public.group_settlements add column if not exists icon text check (icon ~ '^[a-z-]{2,24}$');

-- Null goes back to the icon suggested by the name. Same rule as deleting a goal: who started it, the owner or an admin.
create or replace function public.set_group_goal_icon(p_goal uuid, p_icon text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.group_goals; begin
  select * into g from public.group_goals where id = p_goal;
  if g.id is null or not public.is_circle_member(g.circle_id) then raise exception 'That goal was not found.'; end if;
  if not (coalesce(g.created_by = auth.uid(), false) or coalesce(public.circle_role(g.circle_id), '') in ('owner', 'admin')) then
    raise exception 'Only the person who started it, the owner or an admin can change this icon.';
  end if;
  update public.group_goals set icon = p_icon where id = p_goal;
end $$;

-- What an unpaid "How to settle up" line is for, until the payment is recorded.
create table if not exists public.group_settle_icons (
  circle_id uuid not null references public.circles(id) on delete cascade,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  icon text not null check (icon ~ '^[a-z-]{2,24}$'),
  primary key (circle_id, from_user, to_user),
  check (from_user <> to_user)
);
alter table public.group_settle_icons enable row level security;
revoke all on public.group_settle_icons from anon, authenticated;
grant select on public.group_settle_icons to authenticated;
drop policy if exists "members read settle icons" on public.group_settle_icons;
create policy "members read settle icons" on public.group_settle_icons for select to authenticated using (public.is_circle_member(circle_id));

create or replace function public.set_settle_icon(p_circle uuid, p_from uuid, p_to uuid, p_icon text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); begin
  if uid is null or not public.is_circle_member(p_circle) then raise exception 'You are not in this group.'; end if;
  if p_from is null or p_to is null or uid not in (p_from, p_to) then raise exception 'Only the payer or the person paid can choose this icon.'; end if;
  if (select count(*) from public.circle_members where circle_id = p_circle and user_id in (p_from, p_to)) <> 2 then raise exception 'Both people must be in the group.'; end if;
  insert into public.group_settle_icons (circle_id, from_user, to_user, icon) values (p_circle, p_from, p_to, p_icon)
    on conflict (circle_id, from_user, to_user) do update set icon = excluded.icon;
end $$;

-- The icon moves onto the payment when it is recorded, so the next debt between the two starts without one.
create or replace function public.take_settle_icon() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.group_settle_icons where circle_id = new.circle_id and from_user = new.from_user and to_user = new.to_user returning icon into new.icon;
  return new;
end $$;
drop trigger if exists take_settle_icon on public.group_settlements;
create trigger take_settle_icon before insert on public.group_settlements for each row execute function public.take_settle_icon();

-- ---------- GCash number ----------
create table if not exists public.payment_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gcash_number text not null check (gcash_number ~ '^09[0-9]{9}$'),
  agreed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.payment_details enable row level security;
revoke all on public.payment_details from anon, authenticated;
grant select on public.payment_details to authenticated;
drop policy if exists "only you list your payment details" on public.payment_details;
create policy "only you list your payment details" on public.payment_details for select to authenticated using (user_id = (select auth.uid()));

-- You can only change your own. Null removes it.
create or replace function public.set_gcash_number(p_number text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if p_number is null then delete from public.payment_details where user_id = uid; return; end if;
  if p_number !~ '^09[0-9]{9}$' then raise exception 'Enter an 11-digit mobile number that starts with 09.'; end if;
  insert into public.payment_details (user_id, gcash_number) values (uid, p_number)
    on conflict (user_id) do update set gcash_number = excluded.gcash_number, agreed_at = now(), updated_at = now();
end $$;

-- One person at a time, and only inside a group you are both in now. Null when they have not added one.
create or replace function public.gcash_number_of(p_circle uuid, p_user uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_circle_member(p_circle) then raise exception 'You are not in this group.'; end if;
  if not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_user) then raise exception 'That person is not in this group.'; end if;
  return (select gcash_number from public.payment_details where user_id = p_user);
end $$;

revoke all on function public.set_group_goal_icon(uuid, text), public.set_settle_icon(uuid, uuid, uuid, text), public.take_settle_icon(),
  public.set_gcash_number(text), public.gcash_number_of(uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_group_goal_icon(uuid, text), public.set_settle_icon(uuid, uuid, uuid, text),
  public.set_gcash_number(text), public.gcash_number_of(uuid, uuid) to authenticated;

-- Let the API see the new functions straight away.
notify pgrst, 'reload schema';
commit;
