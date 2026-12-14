-- Full database setup for the chess app (cloud sync, leaderboards, coach reports, premium).
create table if not exists progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz default now()
);
alter table progress enable row level security;
drop policy if exists "own progress" on progress;
create policy "own progress" on progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists scores (
  id bigserial primary key,
  user_id uuid references auth.users on delete cascade,
  name text not null, mode text not null, score int not null, secs int not null,
  created_at timestamptz default now()
);
alter table scores enable row level security;
drop policy if exists "read scores" on scores;
create policy "read scores" on scores for select using (true);
drop policy if exists "insert own scores" on scores;
create policy "insert own scores" on scores for insert with check (auth.uid() = user_id);
create index if not exists scores_mode_idx on scores (mode, score desc, secs);

create table if not exists reports (
  coach_code text not null,
  student_id uuid references auth.users on delete cascade,
  name text, report jsonb, updated_at timestamptz default now(),
  primary key (coach_code, student_id)
);
alter table reports enable row level security;
drop policy if exists "student writes own" on reports;
create policy "student writes own" on reports for all using (auth.uid() = student_id) with check (auth.uid() = student_id);
drop policy if exists "coach reads by code" on reports;
create policy "coach reads by code" on reports for select using (auth.role() = 'authenticated');

create table if not exists assignments (
  id text primary key, coach_code text not null, data jsonb not null,
  created_by uuid default auth.uid(), created_at timestamptz default now()
);
alter table assignments enable row level security;
drop policy if exists "read homework" on assignments;
create policy "read homework" on assignments for select using (auth.role() = 'authenticated');
drop policy if exists "coach writes own" on assignments;
create policy "coach writes own" on assignments for insert with check (auth.uid() = created_by);

-- Premium subscriptions: users read their own row; only the server functions (service role) write.
create table if not exists subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  razorpay_subscription_id text unique,
  status text not null default 'created',
  current_end timestamptz,
  last_payment_id text,
  updated_at timestamptz default now()
);
alter table subscriptions enable row level security;
drop policy if exists "read own subscription" on subscriptions;
create policy "read own subscription" on subscriptions for select using (auth.uid() = user_id);

-- API access (this project does not grant it to new tables automatically)
grant usage on schema public to anon, authenticated, service_role;
grant select on scores to anon;
grant select, insert, update, delete on progress, reports to authenticated;
grant select, insert on scores, assignments to authenticated;
grant usage, select on sequence scores_id_seq to authenticated;
grant select on subscriptions to authenticated;
grant all on progress, scores, reports, assignments, subscriptions to service_role;
grant usage, select on sequence scores_id_seq to service_role;

-- Google Play Billing (Android app): which store the subscription came from, and its purchase token
alter table subscriptions add column if not exists provider text not null default 'razorpay';
alter table subscriptions add column if not exists play_purchase_token text unique;
