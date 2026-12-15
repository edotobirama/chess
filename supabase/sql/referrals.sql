-- Invite a friend: every user gets a short code; a new user who signs up through a friend's link is recorded once,
-- and both get free Premium days. Only the `referral` Edge Function writes these tables.
create table if not exists ref_codes (
  user_id uuid primary key references auth.users on delete cascade,
  code text unique not null,
  created_at timestamptz default now()
);
create table if not exists referrals (
  invitee uuid primary key references auth.users on delete cascade,
  inviter uuid not null references auth.users on delete cascade,
  created_at timestamptz default now()
);
create index if not exists referrals_inviter_idx on referrals (inviter);
alter table ref_codes enable row level security;
alter table referrals enable row level security;
drop policy if exists "read own code" on ref_codes;
create policy "read own code" on ref_codes for select using (auth.uid() = user_id);
drop policy if exists "read own referrals" on referrals;
create policy "read own referrals" on referrals for select using (auth.uid() = inviter or auth.uid() = invitee);
grant select on ref_codes, referrals to authenticated;
grant all on ref_codes, referrals to service_role;

-- subscriptions: which plan was bought, and where it came from (razorpay, play, referral)
alter table subscriptions add column if not exists plan text;
alter table subscriptions add column if not exists provider text;
alter table subscriptions add column if not exists play_purchase_token text;
