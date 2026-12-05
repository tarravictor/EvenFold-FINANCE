-- EvenFold Friends & Groups: one-paste setup for the Supabase SQL Editor.
-- This file is the two migrations below, in order, inside one transaction:
--   supabase/migrations/20261031000000_friend_circles.sql
--   supabase/migrations/20261201000000_friends_groups.sql
-- It is safe to run more than once, and safe if the first one was applied before.
-- If either error stops it, nothing is changed. If you edit a migration, rebuild this file from both.
-- Needs supabase/migrations/20260930000000_evenfold_finance.sql applied first (the live app already uses it).
begin;

-- Friend circles: small groups that share an opt-in status snapshot, joined by invite code or link.
-- Apply to the same Supabase project as 20260930000000_evenfold_finance.sql.
create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  status jsonb not null default '{}'::jsonb check (jsonb_typeof(status) = 'object' and char_length(status::text) <= 1500),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index if not exists circle_members_user_idx on public.circle_members (user_id);

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
revoke all on public.circles, public.circle_members from anon, authenticated;
grant select on public.circles to authenticated;
grant select, delete on public.circle_members to authenticated;
grant update (display_name, status, updated_at) on public.circle_members to authenticated;

-- Security definer so the policies below do not recurse into circle_members' own RLS.
create or replace function public.is_circle_member(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circle_members where circle_id = cid and user_id = (select auth.uid()));
$$;
revoke all on function public.is_circle_member(uuid) from public, anon;
grant execute on function public.is_circle_member(uuid) to authenticated;

drop policy if exists "members read circle" on public.circles;
create policy "members read circle" on public.circles for select to authenticated using (public.is_circle_member(id));
drop policy if exists "members read members" on public.circle_members;
create policy "members read members" on public.circle_members for select to authenticated using (public.is_circle_member(circle_id));
drop policy if exists "update own membership" on public.circle_members;
create policy "update own membership" on public.circle_members for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "leave circle" on public.circle_members;
create policy "leave circle" on public.circle_members for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.new_circle_code() returns text
language plpgsql volatile set search_path = '' as $$
declare alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; result text; begin
  loop
    result := '';
    for i in 1..8 loop
      result := result || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.circles where code = result);
  end loop;
  return result;
end $$;
revoke all on function public.new_circle_code() from public, anon, authenticated;

create or replace function public.create_circle(p_name text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cid uuid; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if (select count(*) from public.circle_members where user_id = uid) >= 10 then raise exception 'You can be in up to 10 circles.'; end if;
  insert into public.circles (name, code, created_by) values (btrim(p_name), public.new_circle_code(), uid) returning id into cid;
  insert into public.circle_members (circle_id, user_id, display_name) values (cid, uid, btrim(p_display_name));
  return cid;
end $$;

create or replace function public.join_circle(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cid uuid; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select id into cid from public.circles where code = upper(btrim(p_code));
  if cid is null then raise exception 'That invite code is not valid.'; end if;
  if exists (select 1 from public.circle_members where circle_id = cid and user_id = uid) then return cid; end if;
  if (select count(*) from public.circle_members where user_id = uid) >= 10 then raise exception 'You can be in up to 10 circles.'; end if;
  if (select count(*) from public.circle_members where circle_id = cid) >= 20 then raise exception 'This circle is full (20 people).'; end if;
  insert into public.circle_members (circle_id, user_id, display_name) values (cid, uid, btrim(p_display_name));
  return cid;
end $$;

-- Creator only: invalidates the old code/link without removing anyone.
create or replace function public.rotate_circle_code(p_circle uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare fresh text; begin
  if not exists (select 1 from public.circles where id = p_circle and created_by = auth.uid()) then raise exception 'Only the creator can change the invite code.'; end if;
  fresh := public.new_circle_code();
  update public.circles set code = fresh where id = p_circle;
  return fresh;
end $$;

-- Leaving the last seat removes the circle.
create or replace function public.leave_circle(p_circle uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.circle_members where circle_id = p_circle and user_id = auth.uid();
  delete from public.circles c where c.id = p_circle and not exists (select 1 from public.circle_members m where m.circle_id = c.id);
end $$;

revoke all on function public.create_circle(text, text), public.join_circle(text, text), public.rotate_circle_code(uuid), public.leave_circle(uuid) from public, anon;
grant execute on function public.create_circle(text, text), public.join_circle(text, text), public.rotate_circle_code(uuid), public.leave_circle(uuid) to authenticated;

-- EvenFold 2.0: Friends & Groups.
-- Builds on 20261031000000_friend_circles.sql (a "circle" is a group). Apply to the same Supabase project, after it.
-- Privacy model: nothing about your money is shared until you opt in. Connections see a status label
-- (on track / watch / over budget) and, if you allow it, one goal's progress. Never amounts or purchases.
-- Group expenses, settlements and goals are visible to members of that group only.

-- ---------------------------------------------------------------- groups: roles and cover icon
alter table public.circles add column if not exists icon text not null default 'users'
  check (icon in ('users', 'home', 'plane', 'utensils', 'heart', 'briefcase', 'gift', 'piggy-bank'));
alter table public.circle_members add column if not exists role text not null default 'member'
  check (role in ('owner', 'admin', 'member'));

-- Existing circles: the creator becomes owner; a circle whose creator left gets its earliest member as owner.
update public.circle_members m set role = 'owner'
  from public.circles c where c.id = m.circle_id and c.created_by = m.user_id;
update public.circle_members m set role = 'owner'
  where (m.circle_id, m.user_id) in (
    select distinct on (circle_id) circle_id, user_id from public.circle_members
    where circle_id not in (select circle_id from public.circle_members where role = 'owner')
    order by circle_id, joined_at);

create or replace function public.circle_role(cid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.circle_members where circle_id = cid and user_id = (select auth.uid());
$$;
revoke all on function public.circle_role(uuid) from public, anon;
grant execute on function public.circle_role(uuid) to authenticated;

-- ---------------------------------------------------------------- group money
create table if not exists public.group_expenses (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  amount_cents integer not null check (amount_cents between 1 and 100000000),
  -- No foreign keys on people: history and balances must survive someone leaving or deleting their account.
  paid_by uuid not null,
  split_among uuid[] not null check (cardinality(split_among) between 1 and 20),
  spent_on date not null default current_date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists group_expenses_circle_idx on public.group_expenses (circle_id, spent_on desc);

create table if not exists public.group_settlements (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  from_user uuid not null,
  to_user uuid not null,
  amount_cents integer not null check (amount_cents between 1 and 100000000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index if not exists group_settlements_circle_idx on public.group_settlements (circle_id, created_at desc);

create table if not exists public.group_goals (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  target_cents integer not null check (target_cents between 100 and 1000000000),
  saved_cents integer not null default 0 check (saved_cents between 0 and 1000000000),
  due date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists group_goals_circle_idx on public.group_goals (circle_id);

create table if not exists public.group_activity (
  id bigint generated always as identity primary key,
  circle_id uuid not null references public.circles(id) on delete cascade,
  actor uuid,
  kind text not null check (kind in ('created', 'join', 'leave', 'expense', 'expense_removed', 'settle', 'goal', 'role', 'edit')),
  text text not null check (char_length(text) <= 200),
  amount_cents integer,
  created_at timestamptz not null default now()
);
create index if not exists group_activity_circle_idx on public.group_activity (circle_id, created_at desc);

alter table public.group_expenses enable row level security;
alter table public.group_settlements enable row level security;
alter table public.group_goals enable row level security;
alter table public.group_activity enable row level security;
revoke all on public.group_expenses, public.group_settlements, public.group_goals, public.group_activity from anon, authenticated;
-- Read-only through the API; every write goes through the functions below, which check membership and roles.
grant select on public.group_expenses, public.group_settlements, public.group_goals, public.group_activity to authenticated;
drop policy if exists "members read expenses" on public.group_expenses;
create policy "members read expenses" on public.group_expenses for select to authenticated using (public.is_circle_member(circle_id));
drop policy if exists "members read settlements" on public.group_settlements;
create policy "members read settlements" on public.group_settlements for select to authenticated using (public.is_circle_member(circle_id));
drop policy if exists "members read goals" on public.group_goals;
create policy "members read goals" on public.group_goals for select to authenticated using (public.is_circle_member(circle_id));
drop policy if exists "members read activity" on public.group_activity;
create policy "members read activity" on public.group_activity for select to authenticated using (public.is_circle_member(circle_id));

create or replace function public.log_group(cid uuid, k text, t text, amount integer default null) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.group_activity (circle_id, actor, kind, text, amount_cents) values (cid, auth.uid(), k, left(t, 200), amount);
$$;
revoke all on function public.log_group(uuid, text, text, integer) from public, anon, authenticated;

create or replace function public.member_name(cid uuid, uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select display_name from public.circle_members where circle_id = cid and user_id = uid), 'A former member');
$$;
revoke all on function public.member_name(uuid, uuid) from public, anon, authenticated;

-- Net position in centavos: positive means the group owes this person. Shares split evenly, and the leftover
-- centavos go to the first people in split_among, matching the app's own split maths.
create or replace function public.group_net(cid uuid, uid uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(amount_cents) from public.group_expenses where circle_id = cid and paid_by = uid), 0)
       - coalesce((select sum(e.amount_cents / cardinality(e.split_among) + case when s.ord <= e.amount_cents % cardinality(e.split_among) then 1 else 0 end)
                   from public.group_expenses e cross join lateral unnest(e.split_among) with ordinality as s(member, ord)
                   where e.circle_id = cid and s.member = uid), 0)
       + coalesce((select sum(amount_cents) from public.group_settlements where circle_id = cid and from_user = uid), 0)
       - coalesce((select sum(amount_cents) from public.group_settlements where circle_id = cid and to_user = uid), 0);
$$;
revoke all on function public.group_net(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- group lifecycle (replaces the circle versions)
create or replace function public.create_circle(p_name text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cid uuid; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if (select count(*) from public.circle_members where user_id = uid) >= 10 then raise exception 'You can be in up to 10 groups.'; end if;
  insert into public.circles (name, code, created_by) values (btrim(p_name), public.new_circle_code(), uid) returning id into cid;
  insert into public.circle_members (circle_id, user_id, display_name, role) values (cid, uid, btrim(p_display_name), 'owner');
  perform public.log_group(cid, 'created', btrim(p_display_name) || ' created the group');
  return cid;
end $$;

create or replace function public.join_circle(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cid uuid; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select id into cid from public.circles where code = upper(btrim(p_code));
  if cid is null then raise exception 'That invite code is not valid.'; end if;
  if exists (select 1 from public.circle_members where circle_id = cid and user_id = uid) then return cid; end if;
  if (select count(*) from public.circle_members where user_id = uid) >= 10 then raise exception 'You can be in up to 10 groups.'; end if;
  if (select count(*) from public.circle_members where circle_id = cid) >= 20 then raise exception 'This group is full (20 people).'; end if;
  insert into public.circle_members (circle_id, user_id, display_name) values (cid, uid, btrim(p_display_name));
  perform public.log_group(cid, 'join', btrim(p_display_name) || ' joined');
  return cid;
end $$;

create or replace function public.rotate_circle_code(p_circle uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare fresh text; begin
  if coalesce(public.circle_role(p_circle), '') not in ('owner', 'admin') then raise exception 'Only the owner or an admin can change the invite code.'; end if;
  fresh := public.new_circle_code();
  update public.circles set code = fresh where id = p_circle;
  return fresh;
end $$;

-- You can leave once your balance in the group is zero. The owner's role passes to the longest-standing admin,
-- or else the longest-standing member. Leaving the last seat removes the group and its history.
create or replace function public.leave_circle(p_circle uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); was text; heir uuid; begin
  select role into was from public.circle_members where circle_id = p_circle and user_id = uid;
  if was is null then return; end if;
  if public.group_net(p_circle, uid) <> 0 then raise exception 'Settle up before you leave this group.'; end if;
  perform public.log_group(p_circle, 'leave', public.member_name(p_circle, uid) || ' left');
  delete from public.circle_members where circle_id = p_circle and user_id = uid;
  if was = 'owner' then
    select user_id into heir from public.circle_members where circle_id = p_circle
      order by (role = 'admin') desc, joined_at limit 1;
    if heir is not null then update public.circle_members set role = 'owner' where circle_id = p_circle and user_id = heir; end if;
  end if;
  delete from public.circles c where c.id = p_circle and not exists (select 1 from public.circle_members m where m.circle_id = c.id);
end $$;

create or replace function public.update_group(p_circle uuid, p_name text, p_icon text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.circle_role(p_circle), '') not in ('owner', 'admin') then raise exception 'Only the owner or an admin can edit the group.'; end if;
  update public.circles set name = btrim(p_name), icon = p_icon where id = p_circle;
  perform public.log_group(p_circle, 'edit', public.member_name(p_circle, auth.uid()) || ' renamed the group to ' || btrim(p_name));
end $$;

-- Owner: make someone an admin or a member, or hand over ownership ('owner').
create or replace function public.set_member_role(p_circle uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); begin
  if public.circle_role(p_circle) is distinct from 'owner' then raise exception 'Only the owner can change roles.'; end if;
  if p_user = uid then raise exception 'Pick someone else.'; end if;
  if p_role not in ('owner', 'admin', 'member') then raise exception 'Unknown role.'; end if;
  if not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_user) then raise exception 'That person is not in this group.'; end if;
  if p_role = 'owner' then update public.circle_members set role = 'admin' where circle_id = p_circle and user_id = uid; end if;
  update public.circle_members set role = p_role where circle_id = p_circle and user_id = p_user;
  perform public.log_group(p_circle, 'role', public.member_name(p_circle, p_user) || ' is now ' || case p_role when 'owner' then 'the owner' when 'admin' then 'an admin' else 'a member' end);
end $$;

-- Owner or admin removes someone. Admins cannot remove the owner or other admins. Balance must be zero.
create or replace function public.remove_member(p_circle uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare mine text := public.circle_role(p_circle); theirs text; begin
  select role into theirs from public.circle_members where circle_id = p_circle and user_id = p_user;
  if theirs is null then return; end if;
  if p_user = auth.uid() then raise exception 'Use Leave group instead.'; end if;
  if not (mine = 'owner' or (mine = 'admin' and theirs = 'member')) then raise exception 'You cannot remove this person.'; end if;
  if public.group_net(p_circle, p_user) <> 0 then raise exception 'Their balance must be settled first.'; end if;
  perform public.log_group(p_circle, 'leave', public.member_name(p_circle, p_user) || ' was removed');
  delete from public.circle_members where circle_id = p_circle and user_id = p_user;
end $$;

-- ---------------------------------------------------------------- expenses, settlements, goals
create or replace function public.add_group_expense(p_circle uuid, p_title text, p_amount_cents integer, p_paid_by uuid, p_split_among uuid[], p_spent_on date default current_date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare eid uuid; people uuid[]; begin
  if not public.is_circle_member(p_circle) then raise exception 'You are not in this group.'; end if;
  -- Drop duplicates but keep the order given: the first people in the list absorb leftover centavos.
  select array_agg(x order by ord) into people from (select distinct on (x) x, ord from unnest(p_split_among) with ordinality u(x, ord) order by x, ord) d;
  if people is null or cardinality(people) = 0 then raise exception 'Pick at least one person to split with.'; end if;
  if exists (select 1 from unnest(people || p_paid_by) x where not exists (select 1 from public.circle_members m where m.circle_id = p_circle and m.user_id = x)) then
    raise exception 'Everyone in the split must be in the group.';
  end if;
  if p_spent_on > current_date + 1 then raise exception 'The date cannot be in the future.'; end if;
  insert into public.group_expenses (circle_id, title, amount_cents, paid_by, split_among, spent_on)
    values (p_circle, btrim(p_title), p_amount_cents, p_paid_by, people, coalesce(p_spent_on, current_date)) returning id into eid;
  perform public.log_group(p_circle, 'expense', public.member_name(p_circle, auth.uid()) || ' added ' || btrim(p_title), p_amount_cents);
  return eid;
end $$;

create or replace function public.delete_group_expense(p_expense uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.group_expenses; begin
  select * into e from public.group_expenses where id = p_expense;
  if e.id is null then return; end if;
  if not (e.created_by = auth.uid() or coalesce(public.circle_role(e.circle_id), '') in ('owner', 'admin')) then
    raise exception 'Only the person who added it, the owner or an admin can remove this expense.';
  end if;
  if exists (select 1 from unnest(e.split_among || e.paid_by) x where not exists (select 1 from public.circle_members m where m.circle_id = e.circle_id and m.user_id = x)) then
    raise exception 'Someone in this expense has left the group, so it can no longer be removed.';
  end if;
  delete from public.group_expenses where id = p_expense;
  perform public.log_group(e.circle_id, 'expense_removed', public.member_name(e.circle_id, auth.uid()) || ' removed ' || e.title, e.amount_cents);
end $$;

-- The payer or the receiver records a payment between two current members.
create or replace function public.record_settlement(p_circle uuid, p_from uuid, p_to uuid, p_amount_cents integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare sid uuid; uid uuid := auth.uid(); begin
  if not public.is_circle_member(p_circle) then raise exception 'You are not in this group.'; end if;
  if uid not in (p_from, p_to) then raise exception 'Only the payer or the person paid can record this.'; end if;
  if not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_from)
     or not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_to) then
    raise exception 'Both people must be in the group.';
  end if;
  insert into public.group_settlements (circle_id, from_user, to_user, amount_cents) values (p_circle, p_from, p_to, p_amount_cents) returning id into sid;
  perform public.log_group(p_circle, 'settle', public.member_name(p_circle, p_from) || ' paid ' || public.member_name(p_circle, p_to), p_amount_cents);
  return sid;
end $$;

create or replace function public.add_group_goal(p_circle uuid, p_name text, p_target_cents integer, p_due date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid; begin
  if not public.is_circle_member(p_circle) then raise exception 'You are not in this group.'; end if;
  if (select count(*) from public.group_goals where circle_id = p_circle) >= 10 then raise exception 'A group can have up to 10 goals.'; end if;
  insert into public.group_goals (circle_id, name, target_cents, due) values (p_circle, btrim(p_name), p_target_cents, p_due) returning id into gid;
  perform public.log_group(p_circle, 'goal', public.member_name(p_circle, auth.uid()) || ' started the goal ' || btrim(p_name), p_target_cents);
  return gid;
end $$;

-- Positive adds to the goal, negative takes out. The saved total never goes below zero.
create or replace function public.contribute_group_goal(p_goal uuid, p_amount_cents integer) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.group_goals; begin
  select * into g from public.group_goals where id = p_goal;
  if g.id is null or not public.is_circle_member(g.circle_id) then raise exception 'That goal was not found.'; end if;
  if p_amount_cents = 0 or abs(p_amount_cents) > 100000000 then raise exception 'Enter an amount.'; end if;
  if g.saved_cents + p_amount_cents < 0 then raise exception 'That is more than the goal has saved.'; end if;
  update public.group_goals set saved_cents = saved_cents + p_amount_cents where id = p_goal;
  perform public.log_group(g.circle_id, 'goal', public.member_name(g.circle_id, auth.uid()) || case when p_amount_cents > 0 then ' added to ' else ' took from ' end || g.name, abs(p_amount_cents));
end $$;

create or replace function public.delete_group_goal(p_goal uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.group_goals; begin
  select * into g from public.group_goals where id = p_goal;
  if g.id is null then return; end if;
  if not (g.created_by = auth.uid() or coalesce(public.circle_role(g.circle_id), '') in ('owner', 'admin')) then
    raise exception 'Only the person who started it, the owner or an admin can delete this goal.';
  end if;
  delete from public.group_goals where id = p_goal;
  perform public.log_group(g.circle_id, 'goal', public.member_name(g.circle_id, auth.uid()) || ' deleted the goal ' || g.name);
end $$;

-- ---------------------------------------------------------------- friends (one-to-one connections)
-- Your friend code is your invite: share it as EVFN-XXXXXXXX, a link or a QR code. There is no search by
-- name or email, so nobody can find you unless you give them your code.
create table if not exists public.friend_codes (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'connected')),
  -- What each side shares with the other. Default is nothing.
  requester_share text not null default 'none' check (requester_share in ('none', 'status', 'status_goals')),
  addressee_share text not null default 'none' check (addressee_share in ('none', 'status', 'status_goals')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists connections_pair_idx on public.connections (least(requester, addressee), greatest(requester, addressee));
create index if not exists connections_addressee_idx on public.connections (addressee);

-- Your own status snapshot. Only you can read the row; connections get a filtered view through list_connections().
create table if not exists public.shared_status (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  health text check (health in ('on_track', 'watch', 'over_budget')),
  goal jsonb check (goal is null or (jsonb_typeof(goal) = 'object' and char_length(goal::text) <= 200)),
  updated_at timestamptz not null default now()
);

alter table public.friend_codes enable row level security;
alter table public.connections enable row level security;
alter table public.shared_status enable row level security;
revoke all on public.friend_codes, public.connections, public.shared_status from anon, authenticated;
grant select on public.friend_codes to authenticated;
grant select, insert, update, delete on public.shared_status to authenticated;
drop policy if exists "read own friend code" on public.friend_codes;
create policy "read own friend code" on public.friend_codes for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "own status" on public.shared_status;
create policy "own status" on public.shared_status for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.clean_friend_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select case when char_length(c) = 12 and left(c, 4) = 'EVFN' then substr(c, 5) else c end
  from (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as c) s;
$$;

-- Returns your code, creating it the first time. Also keeps your display name current.
create or replace function public.my_friend_code(p_display_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); result text; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  update public.friend_codes set display_name = btrim(p_display_name) where user_id = uid returning code into result;
  if result is null then
    loop
      result := public.new_circle_code();
      exit when not exists (select 1 from public.friend_codes where code = result);
    end loop;
    insert into public.friend_codes (user_id, code, display_name) values (uid, result, btrim(p_display_name));
  end if;
  return result;
end $$;

create or replace function public.rotate_friend_code() returns text
language plpgsql security definer set search_path = '' as $$
declare fresh text; begin
  loop
    fresh := public.new_circle_code();
    exit when not exists (select 1 from public.friend_codes where code = fresh);
  end loop;
  update public.friend_codes set code = fresh where user_id = auth.uid();
  if not found then raise exception 'You do not have a friend code yet.'; end if;
  return fresh;
end $$;

-- Sends a request. If they already asked you, this accepts theirs instead.
create or replace function public.request_connection(p_code text, p_display_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); target uuid; existing public.connections; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select user_id into target from public.friend_codes where code = public.clean_friend_code(p_code);
  if target is null then raise exception 'That friend code is not valid.'; end if;
  if target = uid then raise exception 'That is your own code.'; end if;
  perform public.my_friend_code(p_display_name);
  select * into existing from public.connections
    where least(requester, addressee) = least(uid, target) and greatest(requester, addressee) = greatest(uid, target);
  if existing.id is not null then
    if existing.status = 'pending' and existing.addressee = uid then
      update public.connections set status = 'connected', responded_at = now() where id = existing.id;
      return 'connected';
    end if;
    return existing.status;
  end if;
  if (select count(*) from public.connections where requester = uid and status = 'pending') >= 30 then raise exception 'You have too many requests waiting. Try again later.'; end if;
  if (select count(*) from public.connections where uid in (requester, addressee)) >= 200 then raise exception 'You can have up to 200 friends.'; end if;
  insert into public.connections (requester, addressee) values (uid, target);
  return 'pending';
end $$;

create or replace function public.respond_connection(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_accept then
    update public.connections set status = 'connected', responded_at = now() where id = p_id and addressee = auth.uid() and status = 'pending';
  else
    delete from public.connections where id = p_id and addressee = auth.uid() and status = 'pending';
  end if;
  if not found then raise exception 'That request is no longer waiting.'; end if;
end $$;

-- Either side can cancel a request or remove a friend.
create or replace function public.remove_connection(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.connections where id = p_id and auth.uid() in (requester, addressee);
$$;

create or replace function public.set_connection_share(p_id uuid, p_level text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_level not in ('none', 'status', 'status_goals') then raise exception 'Unknown sharing level.'; end if;
  update public.connections set
    requester_share = case when requester = auth.uid() then p_level else requester_share end,
    addressee_share = case when addressee = auth.uid() then p_level else addressee_share end
  where id = p_id and auth.uid() in (requester, addressee);
  if not found then raise exception 'That friend was not found.'; end if;
end $$;

-- Your friends and requests. Their status appears only once connected, and only at the level they chose for you.
create or replace function public.list_connections()
returns table (id uuid, friend_id uuid, friend_name text, state text, my_share text, their_health text, their_goal jsonb, their_updated_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id,
         o.uid,
         coalesce(f.display_name, 'EvenFold user'),
         case when c.status = 'connected' then 'connected' when c.requester = auth.uid() then 'pending_outgoing' else 'pending_incoming' end,
         case when c.requester = auth.uid() then c.requester_share else c.addressee_share end,
         case when c.status = 'connected' and o.share <> 'none' then s.health end,
         case when c.status = 'connected' and o.share = 'status_goals' then s.goal end,
         case when c.status = 'connected' and o.share <> 'none' then s.updated_at end,
         c.created_at
  from public.connections c
  cross join lateral (select case when c.requester = auth.uid() then c.addressee else c.requester end as uid,
                             case when c.requester = auth.uid() then c.addressee_share else c.requester_share end as share) o
  left join public.friend_codes f on f.user_id = o.uid
  left join public.shared_status s on s.user_id = o.uid
  where auth.uid() in (c.requester, c.addressee)
  order by c.created_at desc;
$$;

revoke all on function public.update_group(uuid, text, text), public.set_member_role(uuid, uuid, text), public.remove_member(uuid, uuid),
  public.add_group_expense(uuid, text, integer, uuid, uuid[], date), public.delete_group_expense(uuid), public.record_settlement(uuid, uuid, uuid, integer),
  public.add_group_goal(uuid, text, integer, date), public.contribute_group_goal(uuid, integer), public.delete_group_goal(uuid),
  public.my_friend_code(text), public.rotate_friend_code(), public.request_connection(text, text), public.respond_connection(uuid, boolean),
  public.remove_connection(uuid), public.set_connection_share(uuid, text), public.list_connections(), public.clean_friend_code(text) from public, anon;
grant execute on function public.update_group(uuid, text, text), public.set_member_role(uuid, uuid, text), public.remove_member(uuid, uuid),
  public.add_group_expense(uuid, text, integer, uuid, uuid[], date), public.delete_group_expense(uuid), public.record_settlement(uuid, uuid, uuid, integer),
  public.add_group_goal(uuid, text, integer, date), public.contribute_group_goal(uuid, integer), public.delete_group_goal(uuid),
  public.my_friend_code(text), public.rotate_friend_code(), public.request_connection(text, text), public.respond_connection(uuid, boolean),
  public.remove_connection(uuid), public.set_connection_share(uuid, text), public.list_connections() to authenticated;

commit;
