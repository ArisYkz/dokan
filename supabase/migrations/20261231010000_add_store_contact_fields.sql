-- Store contact details printed on invoices.
alter table public.stores
  add column if not exists store_address text,
  add column if not exists store_phone text;
