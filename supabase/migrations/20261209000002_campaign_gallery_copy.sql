alter table public.storefront_settings
  add column if not exists campaign_gallery_eyebrow text,
  add column if not exists campaign_gallery_title text,
  add column if not exists campaign_gallery_description text;
