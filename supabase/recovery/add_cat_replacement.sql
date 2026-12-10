-- Bellydontbully replacement project only: mfykyhcltyqisipchpef.
-- Do not run on the legacy project. No data is copied or removed.
alter table public.cats
  add column if not exists name_en text,
  add column if not exists collar_status text not null default 'stray' check (collar_status in ('stray', 'collared')),
  add column if not exists translations jsonb not null default '{}'::jsonb,
  add column if not exists discovered_by text not null default 'ทาสแมวนิรนาม',
  add column if not exists likes_count integer not null default 0,
  add column if not exists edit_count integer not null default 0,
  add column if not exists owner_token text;

-- Existing read/insert RLS remains enabled. Public reads must exclude edit credentials.
revoke select on public.cats from public, anon, authenticated;
grant select (id, name, name_en, location, lat, lng, belly_status, collar_status,
  belly_text, details, photo_urls, discovered_by, likes_count, edit_count, translations, created_at)
  on public.cats to anon, authenticated;

-- Keep Realtime enabled for the original fields, without the credential column.
alter publication supabase_realtime drop table public.cats;
alter publication supabase_realtime add table public.cats
  (id, name, location, lat, lng, belly_status, belly_text, details, photo_urls, created_at);

-- Prevent already-open pre-fix bundles from overwriting the legacy device key.
-- This is a client version check, not access control; the map still allows public contributions.
create policy "Add Cat uses project-scoped ownership"
  on public.cats as restrictive for insert to anon, authenticated
  with check (
    coalesce(current_setting('request.headers', true), '') <> ''
    and (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-client-info')
      = 'bellydontbully-v2-owner-scope/1'
  );
notify pgrst, 'reload schema';
