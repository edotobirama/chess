-- Premium subscriptions (Razorpay). Users can read their own row; only the server functions can write.
create table if not exists subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  razorpay_subscription_id text unique,
  status text not null default 'created',
  current_end timestamptz,
  last_payment_id text,
  updated_at timestamptz default now()
);
alter table subscriptions enable row level security;
create policy "read own subscription" on subscriptions for select using (auth.uid() = user_id);
-- no insert/update policies: the service-role key used by the Edge Functions bypasses RLS
