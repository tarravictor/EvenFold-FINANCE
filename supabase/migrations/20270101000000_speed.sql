-- Speed: indexes that match how the app filters and sorts, and access rules that run once per query, not once per row.
-- Apply after every earlier file in this folder. One transaction, safe to run twice. Adds no data and changes no data.
-- Who can read what stays exactly the same.
begin;

-- ---------- Indexes that match each list's filter and full sort order ----------
create index if not exists group_expenses_list_idx on public.group_expenses (circle_id, spent_on desc, created_at desc, id);
create index if not exists group_settlements_list_idx on public.group_settlements (circle_id, created_at desc, id);
create index if not exists group_goals_list_idx on public.group_goals (circle_id, created_at);
create index if not exists group_payment_proofs_list_idx on public.group_payment_proofs (circle_id, settlement_id);
-- The four above start with the same columns as these older ones, which would only slow down saving.
drop index if exists public.group_expenses_circle_idx;
drop index if exists public.group_settlements_circle_idx;
drop index if exists public.group_goals_circle_idx;
drop index if exists public.group_payment_proofs_circle_idx;

-- ---------- Columns that point at an account and had no index ----------
-- Searched whenever an account is deleted, and by the friend and settle-up functions.
create index if not exists circles_created_by_idx on public.circles (created_by);
create index if not exists connections_requester_idx on public.connections (requester, status);
create index if not exists group_settle_icons_from_idx on public.group_settle_icons (from_user);
create index if not exists group_settle_icons_to_idx on public.group_settle_icons (to_user);

-- ---------- Access rules: one lookup per query ----------
-- The old rules called is_circle_member() or shares_group_with() again for every row. These return the whole list
-- once, and "= any (array(select ...))" lets the database use it with an index.
create or replace function public.my_circle_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select circle_id from public.circle_members where user_id = (select auth.uid());
$$;
create or replace function public.my_group_people() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct theirs.user_id from public.circle_members mine join public.circle_members theirs on theirs.circle_id = mine.circle_id
    where mine.user_id = (select auth.uid());
$$;
revoke all on function public.my_circle_ids(), public.my_group_people() from public, anon;
grant execute on function public.my_circle_ids(), public.my_group_people() to authenticated;

alter policy "members read circle" on public.circles using (id = any (array(select public.my_circle_ids())));
alter policy "members read members" on public.circle_members using (circle_id = any (array(select public.my_circle_ids())));
alter policy "members read expenses" on public.group_expenses using (circle_id = any (array(select public.my_circle_ids())));
alter policy "members read settlements" on public.group_settlements using (circle_id = any (array(select public.my_circle_ids())));
alter policy "members read goals" on public.group_goals using (circle_id = any (array(select public.my_circle_ids())));
alter policy "members read activity" on public.group_activity using (circle_id = any (array(select public.my_circle_ids())));
alter policy "members read settle icons" on public.group_settle_icons using (circle_id = any (array(select public.my_circle_ids())));
alter policy "payer and receiver read proof" on public.group_payment_proofs using (
  circle_id = any (array(select public.my_circle_ids())) and exists (
    select 1 from public.group_settlements s where s.id = settlement_id and (select auth.uid()) in (s.from_user, s.to_user)));
alter policy "you and your groups see your photo" on public.profile_photos using (
  user_id = (select auth.uid()) or user_id = any (array(select public.my_group_people())));

notify pgrst, 'reload schema';
commit;

analyze public.group_expenses, public.group_settlements, public.group_goals, public.group_payment_proofs, public.circles,
  public.connections, public.group_settle_icons, public.circle_members, public.group_activity, public.profile_photos;
