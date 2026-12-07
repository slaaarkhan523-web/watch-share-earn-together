-- Public profile view: display information only, banned accounts excluded.
create or replace view public.profiles_public as
  select
    id,
    username,
    display_name,
    avatar_url,
    bio,
    followers_count,
    following_count,
    total_views,
    total_likes,
    is_creator_unlocked,
    is_verified,
    total_earned_coins,
    created_at
  from public.profiles
  where is_banned = false;

grant select on public.profiles_public to anon, authenticated;
grant all on public.profiles_public to service_role;

-- Direct reads of the full profiles table are limited to the owner and admins.
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;

create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or public.has_role(auth.uid(), 'admin')
  );