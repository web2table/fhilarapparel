alter table public.storefront_settings
  add column if not exists announcement_enabled boolean not null default false;

alter table public.storefront_settings
  add column if not exists announcement_messages jsonb not null default '[]'::jsonb;
