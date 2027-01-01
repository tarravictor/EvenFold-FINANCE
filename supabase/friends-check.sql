-- EvenFold Friends & Groups: read-only check. Run it in the Supabase SQL Editor before and after setup.
-- Every row should say "yes" before Friends & Groups is switched on in the app.
select item, case when ok then 'yes' else 'MISSING' end as ready from (values
  ('groups table (friend_circles)',        to_regclass('public.circles') is not null),
  ('group members table (friend_circles)', to_regclass('public.circle_members') is not null),
  ('member roles (friends_groups)',        exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'circle_members' and column_name = 'role')),
  ('group expenses (friends_groups)',      to_regclass('public.group_expenses') is not null),
  ('group settle-ups (friends_groups)',    to_regclass('public.group_settlements') is not null),
  ('group goals (friends_groups)',         to_regclass('public.group_goals') is not null),
  ('group activity (friends_groups)',      to_regclass('public.group_activity') is not null),
  ('friend codes (friends_groups)',        to_regclass('public.friend_codes') is not null),
  ('friend connections (friends_groups)',  to_regclass('public.connections') is not null),
  ('shared status (friends_groups)',       to_regclass('public.shared_status') is not null),
  ('list_connections function',            to_regprocedure('public.list_connections()') is not null),
  ('add_group_expense function',           to_regprocedure('public.add_group_expense(uuid, text, integer, uuid, uuid[], date)') is not null),
  ('payment method (payment_proof)',       exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'group_settlements' and column_name = 'method')),
  ('record_payment function (payment_proof)', to_regprocedure('public.record_payment(uuid, uuid, uuid, integer, text, text)') is not null),
  ('private payment proofs (payment_proof)', exists (select 1 from pg_class where oid = to_regclass('public.group_payment_proofs') and relrowsecurity)),
  ('private profile photos (profile_photos)', exists (select 1 from pg_class where oid = to_regclass('public.profile_photos') and relrowsecurity)),
  ('set_profile_photo function (profile_photos)', to_regprocedure('public.set_profile_photo(text)') is not null),
  ('goal and payment icons (icons_and_gcash)', to_regclass('public.group_settle_icons') is not null and to_regprocedure('public.set_group_goal_icon(uuid, text)') is not null),
  ('private GCash numbers (icons_and_gcash)', exists (select 1 from pg_class where oid = to_regclass('public.payment_details') and relrowsecurity)),
  ('speed indexes and access rules (speed)', to_regclass('public.group_expenses_list_idx') is not null and to_regclass('public.connections_requester_idx') is not null and to_regprocedure('public.my_circle_ids()') is not null and to_regprocedure('public.my_group_people()') is not null),
  ('row level security on every table',    (select count(*) = 9 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
        and c.relname in ('circles', 'circle_members', 'group_expenses', 'group_settlements', 'group_goals', 'group_activity', 'friend_codes', 'connections', 'shared_status')))
) as t(item, ok);
