-- Per-chat Telegram bot language chosen via /start (English / Bangla).
create table if not exists public.telegram_chat_languages (
  chat_id text primary key,
  language text not null default 'en' check (language in ('en', 'bn')),
  updated_at timestamptz not null default now()
);

alter table public.telegram_chat_languages enable row level security;
-- Only edge functions (service role) read/write this table; no public policies.
