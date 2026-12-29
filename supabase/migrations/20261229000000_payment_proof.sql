-- Group payments: cash or online, with a proof screenshot for online payments.
-- Apply after 20261201000000_friends_groups.sql. One transaction, safe to run twice.
-- The older record_settlement function stays, so app copies that are still open keep working.
-- Privacy: only the payer and the person paid can open a proof. Other members only see "Online".
begin;

alter table public.group_settlements add column if not exists method text check (method in ('cash', 'online'));

-- Kept in the database, not in a file bucket: a payment and its proof are saved together or not at all, and a
-- proof goes away with its payment, its group or the account of the person who added it.
create table if not exists public.group_payment_proofs (
  settlement_id uuid primary key references public.group_settlements(id) on delete cascade,
  circle_id uuid not null references public.circles(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  image bytea not null check (octet_length(image) between 100 and 400000 and substring(image from 1 for 3) = '\xffd8ff'::bytea),
  created_at timestamptz not null default now()
);
create index if not exists group_payment_proofs_circle_idx on public.group_payment_proofs (circle_id);
create index if not exists group_payment_proofs_uploader_idx on public.group_payment_proofs (uploaded_by, created_at);

alter table public.group_payment_proofs enable row level security;
revoke all on public.group_payment_proofs from anon, authenticated;
grant select on public.group_payment_proofs to authenticated;
drop policy if exists "payer and receiver read proof" on public.group_payment_proofs;
create policy "payer and receiver read proof" on public.group_payment_proofs for select to authenticated using (
  public.is_circle_member(circle_id) and exists (
    select 1 from public.group_settlements s where s.id = settlement_id and (select auth.uid()) in (s.from_user, s.to_user)));

-- p_proof is a JPEG as base64. It is required for online payments and refused for cash.
create or replace function public.record_payment(p_circle uuid, p_from uuid, p_to uuid, p_amount_cents integer, p_method text, p_proof text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare sid uuid; uid uuid := auth.uid(); img bytea; begin
  if uid is null or not public.is_circle_member(p_circle) then raise exception 'You are not in this group.'; end if;
  if p_from is null or p_to is null or uid not in (p_from, p_to) then raise exception 'Only the payer or the person paid can record this.'; end if;
  if not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_from)
     or not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_to) then
    raise exception 'Both people must be in the group.';
  end if;
  if p_method is null or p_method not in ('cash', 'online') then raise exception 'Choose cash or online payment.'; end if;
  if p_method = 'cash' and p_proof is not null then raise exception 'Cash payments do not take a screenshot.'; end if;
  if p_method = 'online' then
    if coalesce(p_proof, '') = '' then raise exception 'Add a screenshot of the online payment.'; end if;
    if length(p_proof) > 540000 then raise exception 'That screenshot is too large.'; end if;
    begin img := decode(p_proof, 'base64'); exception when others then raise exception 'That screenshot could not be read.'; end;
    if octet_length(img) not between 100 and 400000 or substring(img from 1 for 3) <> '\xffd8ff'::bytea then raise exception 'That screenshot could not be read.'; end if;
    if (select count(*) from public.group_payment_proofs where uploaded_by = uid and created_at > now() - interval '1 day') >= 30 then
      raise exception 'You have added 30 screenshots today. Please try again tomorrow.';
    end if;
  end if;
  insert into public.group_settlements (circle_id, from_user, to_user, amount_cents, method) values (p_circle, p_from, p_to, p_amount_cents, p_method) returning id into sid;
  if img is not null then insert into public.group_payment_proofs (settlement_id, circle_id, uploaded_by, image) values (sid, p_circle, uid, img); end if;
  perform public.log_group(p_circle, 'settle', public.member_name(p_circle, p_from) || ' paid ' || public.member_name(p_circle, p_to) || case p_method when 'cash' then ' in cash' else ' online' end, p_amount_cents);
  return sid;
end $$;

-- Runs with the caller's own rights, so the read policy above decides who gets the image. Null when not allowed.
create or replace function public.payment_proof(p_settlement uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select translate(encode(image, 'base64'), E'\n', '') from public.group_payment_proofs where settlement_id = p_settlement;
$$;

revoke all on function public.record_payment(uuid, uuid, uuid, integer, text, text), public.payment_proof(uuid) from public, anon;
grant execute on function public.record_payment(uuid, uuid, uuid, integer, text, text), public.payment_proof(uuid) to authenticated;

-- Let the API see the new functions straight away.
notify pgrst, 'reload schema';
commit;
