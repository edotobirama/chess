# Cloud sync, accounts, leaderboards and online coaching (optional)

The app works fully offline. Turn on the cloud features once you host it online (see MONETIZE.md) and want users to have accounts.
It uses **Supabase**: a free tier of 50,000 monthly users, no credit card needed.

## 1. Create the project (about 5 minutes)
1. Sign up at https://supabase.com and create a new project (choose the Mumbai region for India).
2. Go to **Project Settings → API** and copy the **Project URL** and the **anon public key**.
3. Go to **Authentication → URL Configuration**:
   - **Site URL:** your app address, e.g. `https://yourname.github.io/chess-ascent/`
   - **Redirect URLs:** add the same address, plus `http://localhost:8765/` for testing on your PC.

## 2. Create the tables
Open **SQL Editor → New query**, paste this, and press **Run**:

```sql
-- progress: one row per user, the whole training state as JSON
create table progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz default now()
);
alter table progress enable row level security;
create policy "own progress" on progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- leaderboards
create table scores (
  id bigserial primary key,
  user_id uuid references auth.users on delete cascade,
  name text not null, mode text not null, score int not null, secs int not null,
  created_at timestamptz default now()
);
alter table scores enable row level security;
create policy "read scores" on scores for select using (true);
create policy "insert own scores" on scores for insert with check (auth.uid() = user_id);
create index on scores (mode, score desc, secs);

-- coach reports (student -> coach, matched by a coach code)
create table reports (
  coach_code text not null,
  student_id uuid references auth.users on delete cascade,
  name text, report jsonb, updated_at timestamptz default now(),
  primary key (coach_code, student_id)
);
alter table reports enable row level security;
create policy "student writes own" on reports for all using (auth.uid() = student_id) with check (auth.uid() = student_id);
create policy "coach reads by code" on reports for select using (auth.role() = 'authenticated');

-- homework (coach -> students with the same code)
create table assignments (
  id text primary key, coach_code text not null, data jsonb not null,
  created_by uuid default auth.uid(), created_at timestamptz default now()
);
alter table assignments enable row level security;
create policy "read homework" on assignments for select using (auth.role() = 'authenticated');
create policy "coach writes own" on assignments for insert with check (auth.uid() = created_by);
```

The coach code works like a shared password: anyone signed in who knows it can read the reports filed under it. Pick long, unguessable codes (e.g. `ramesh-academy-7f3k9q`). For a paid product, tighten this later with a proper `coaches` table.

## 3. Connect the app
- **For everyone who uses your hosted site:** edit `data/cloud-config.js`:
  ```js
  window.CLOUD_CONFIG = { url: 'https://xxxx.supabase.co', key: 'eyJhbGciOi...' };
  ```
  The anon key is meant to be public; the row-level-security rules above protect the data.
- **Or just for yourself:** Settings → Cloud sync, then paste the URL and key.

Then enter your email, click the link in the email, and you're signed in. Progress syncs automatically about every 15 seconds after any change, and whichever device has the newest data wins.
