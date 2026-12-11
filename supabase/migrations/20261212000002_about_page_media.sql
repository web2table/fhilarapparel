alter table public.storefront_settings
  add column if not exists about_image_url text,
  add column if not exists about_gallery jsonb not null default '[]'::jsonb;
