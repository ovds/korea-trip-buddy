-- Korea Trip Buddy schema
-- Matches src/integrations/supabase/types.ts plus itemized_data (used by the app).

create extension if not exists "pgcrypto";

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  sender text not null,
  amount_paid numeric not null,
  currency text not null default 'SGD',
  amount_in_sgd numeric not null,
  receivers text[] not null,
  splits jsonb not null default '[]'::jsonb,
  split_type text not null default 'equal',
  category text not null,
  description text not null,
  date date not null default current_date,
  is_pre_trip boolean not null default false,
  created_by text not null,
  itemized_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  transaction_id uuid,
  performed_by text not null,
  details text not null,
  timestamp timestamptz not null default now()
);

create index transactions_created_at_idx on public.transactions (created_at desc);
create index audit_log_timestamp_idx on public.audit_log (timestamp desc);

-- Keep updated_at current
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

-- RLS: permissive, no auth (closed group app)
alter table public.transactions enable row level security;
alter table public.audit_log enable row level security;

create policy "anon full access" on public.transactions
  for all to anon, authenticated using (true) with check (true);

create policy "anon read" on public.audit_log
  for select to anon, authenticated using (true);
create policy "anon insert" on public.audit_log
  for insert to anon, authenticated with check (true);

-- Realtime
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.audit_log;
