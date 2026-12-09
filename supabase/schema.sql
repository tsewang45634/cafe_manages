-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.recipes (
  id         text primary key,          -- drink slug, e.g. "mango-matcha"
  data       jsonb not null,            -- serving, prep, ingredients, steps, notes, by
  updated_at timestamptz not null default now()
);

-- Lock the table: only the website's server (using the secret key) can read or write it.
alter table public.recipes enable row level security;

-- Let the website's server key read and save recipes.
grant select, insert, update on public.recipes to service_role;
