-- Dedicated public bucket for FHILAR homepage campaign films.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'campaign-media',
  'campaign-media',
  true,
  104857600,
  array['video/mp4','video/webm','video/quicktime','video/x-m4v']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Management can upload campaign media" on storage.objects;
create policy "Management can upload campaign media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'campaign-media'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'management'
);

drop policy if exists "Management can update campaign media" on storage.objects;
create policy "Management can update campaign media"
on storage.objects for update to authenticated
using (
  bucket_id = 'campaign-media'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'management'
)
with check (
  bucket_id = 'campaign-media'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'management'
);

drop policy if exists "Management can delete campaign media" on storage.objects;
create policy "Management can delete campaign media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'campaign-media'
  and (auth.jwt() -> 'app_metadata' ->> 'role') = 'management'
);

drop policy if exists "Public can view campaign media" on storage.objects;
create policy "Public can view campaign media"
on storage.objects for select to anon, authenticated
using (bucket_id = 'campaign-media');
