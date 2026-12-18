-- Security hardening (Dec 2026).
-- 1. Coach reports and homework: before this, any signed-in user could read every report and every assignment.
--    Now a coach code belongs to the first coach who uses it, only that coach reads the reports sent to it,
--    and a student reads homework only for a code they have sent a report to.
create table if not exists coach_codes (
  code text primary key check (length(code) between 6 and 40),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz default now()
);
alter table coach_codes enable row level security;
drop policy if exists "read own codes" on coach_codes;
create policy "read own codes" on coach_codes for select to authenticated using (owner = auth.uid());
drop policy if exists "claim a code" on coach_codes;
create policy "claim a code" on coach_codes for insert to authenticated with check (owner = auth.uid());
grant select, insert on coach_codes to authenticated;
grant all on coach_codes to service_role;

drop policy if exists "coach reads by code" on reports;
drop policy if exists "coach reads own code" on reports;
create policy "coach reads own code" on reports for select to authenticated
  using (exists (select 1 from coach_codes c where c.code = reports.coach_code and c.owner = auth.uid()));

drop policy if exists "read homework" on assignments;
drop policy if exists "read own homework" on assignments;
create policy "read own homework" on assignments for select to authenticated
  using (created_by = auth.uid()
      or exists (select 1 from reports r where r.coach_code = assignments.coach_code and r.student_id = auth.uid()));
drop policy if exists "coach writes own" on assignments;
create policy "coach writes own" on assignments for insert to authenticated
  with check (created_by = auth.uid()
      and exists (select 1 from coach_codes c where c.code = assignments.coach_code and c.owner = auth.uid()));

-- 2. Leaderboard: readers get only the public columns (not user ids), and scores must be sensible.
revoke select on scores from anon, authenticated;
grant select (id, name, mode, score, secs, created_at) on scores to anon, authenticated;
alter table scores drop constraint if exists scores_sane;
alter table scores add constraint scores_sane check (score between 0 and 1000 and secs between 0 and 86400 and length(name) <= 40 and length(mode) <= 40);

-- 3. The app never needs TRUNCATE, TRIGGER or REFERENCES through the API.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
