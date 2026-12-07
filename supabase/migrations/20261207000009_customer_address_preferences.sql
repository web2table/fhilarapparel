alter table public.customer_addresses add column if not exists address_label text not null default 'Home';
