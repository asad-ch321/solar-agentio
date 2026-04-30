create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paddle_transaction_id text not null unique,
  paddle_customer_id text,
  paddle_subscription_id text,
  description text,
  amount_cents integer not null default 0,
  currency text not null default 'USD',
  status text not null default 'completed',
  environment text not null default 'sandbox',
  invoice_url text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_transactions_user on public.transactions(user_id, environment, occurred_at desc);

alter table public.transactions enable row level security;

create policy "Users view own transactions"
  on public.transactions for select
  using (auth.uid() = user_id);

create policy "Service role manages transactions"
  on public.transactions for all
  using (auth.role() = 'service_role');