alter table public.customer_addresses
  add column if not exists recipient_name text not null default '',
  add column if not exists contact_number text not null default '';
