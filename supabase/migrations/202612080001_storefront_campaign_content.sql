alter table public.storefront_settings
  add column if not exists campaign_video_url text,
  add column if not exists campaign_gallery jsonb not null default '[]'::jsonb,
  add column if not exists marketing_headline text,
  add column if not exists marketing_subheadline text,
  add column if not exists marketing_caption text;
