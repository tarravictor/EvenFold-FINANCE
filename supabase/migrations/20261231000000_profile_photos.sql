-- Profile photos: one small square picture per account, set in Account settings and shown in Groups.
-- Apply after 20261031000000_friend_circles.sql. One transaction, safe to run twice.
-- Privacy: only you and people who are in a group with you right now can load your photo.
begin;

-- Kept in the database, not in a file bucket: there is no public link, and it goes away with the account.
create table if not exists public.profile_photos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  image bytea not null check (octet_length(image) between 100 and 60000 and substring(image from 1 for 3) = '\xffd8ff'::bytea),
  updated_at timestamptz not null default now()
);

-- Security definer so the policy below does not depend on circle_members' own row rules.
create or replace function public.shares_group_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circle_members mine join public.circle_members theirs on theirs.circle_id = mine.circle_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user);
$$;

alter table public.profile_photos enable row level security;
revoke all on public.profile_photos from anon, authenticated;
grant select on public.profile_photos to authenticated;
drop policy if exists "you and your groups see your photo" on public.profile_photos;
create policy "you and your groups see your photo" on public.profile_photos for select to authenticated using (
  user_id = (select auth.uid()) or public.shares_group_with(user_id));

-- p_image is a JPEG as base64. Null removes the photo. You can only change your own.
create or replace function public.set_profile_photo(p_image text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); img bytea; saved timestamptz; begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if p_image is null then delete from public.profile_photos where user_id = uid; return null; end if;
  if length(p_image) > 82000 then raise exception 'That photo is too large.'; end if;
  begin img := decode(p_image, 'base64'); exception when others then raise exception 'That photo could not be read.'; end;
  if octet_length(img) not between 100 and 60000 or substring(img from 1 for 3) <> '\xffd8ff'::bytea then raise exception 'That photo could not be read.'; end if;
  insert into public.profile_photos (user_id, image, updated_at) values (uid, img, clock_timestamp())
    on conflict (user_id) do update set image = excluded.image, updated_at = excluded.updated_at returning updated_at into saved;
  return saved;
end $$;

-- Runs with the caller's own rights, so the read policy above decides whose photos come back.
create or replace function public.profile_photo_images(p_users uuid[]) returns table (user_id uuid, updated_at timestamptz, image text)
language sql stable security invoker set search_path = '' as $$
  select p.user_id, p.updated_at, translate(encode(p.image, 'base64'), E'\n', '') from public.profile_photos p where p.user_id = any (p_users[1:50]);
$$;

revoke all on function public.shares_group_with(uuid), public.set_profile_photo(text), public.profile_photo_images(uuid[]) from public, anon;
grant execute on function public.shares_group_with(uuid), public.set_profile_photo(text), public.profile_photo_images(uuid[]) to authenticated;

-- Let the API see the new functions straight away.
notify pgrst, 'reload schema';
commit;
