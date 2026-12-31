-- Merchant-entered offer headline(s) shown as a scrolling ticker on the storefront.
-- One offer per line (or separated by |).
alter table public.stores
  add column if not exists offer_feed text;
