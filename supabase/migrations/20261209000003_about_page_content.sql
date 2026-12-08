alter table public.storefront_settings
  add column if not exists about_eyebrow text,
  add column if not exists about_title text,
  add column if not exists about_intro text,
  add column if not exists about_manifesto_heading text,
  add column if not exists about_manifesto text,
  add column if not exists about_approach_heading text,
  add column if not exists about_approach text,
  add column if not exists about_closing_heading text,
  add column if not exists about_closing text;
