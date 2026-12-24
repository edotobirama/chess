-- Online play between ChessLearner players (any variant): quick match, invite links, server clocks and ratings.
-- Run once in Supabase → SQL Editor (after setup.sql). Safe to run again.
-- Moves are checked by both players' apps (js/vchess.js); the server checks whose turn it is and runs the clocks.

create extension if not exists pgcrypto;

create table if not exists public.online_games (
  id uuid primary key default gen_random_uuid(),
  variant text not null default 'standard',
  initial_fen text,
  white uuid references auth.users on delete set null,
  black uuid references auth.users on delete set null,
  white_name text, black_name text,
  white_rating int, black_rating int,
  clock_initial int not null default 600,      -- seconds
  clock_increment int not null default 0,      -- seconds
  white_ms bigint, black_ms bigint,
  moves text not null default '',              -- UCI moves, space separated
  ply int not null default 0,
  last_move_at timestamptz,
  status text not null default 'waiting',      -- waiting (quick match) | invite | active | finished | aborted
  result text, reason text,                    -- '1-0' | '0-1' | '1/2-1/2'
  draw_offer text,                             -- 'w' | 'b'
  rated boolean not null default true,
  creator_color text,                          -- for invites: 'w' | 'b' (null = random)
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists online_games_wait on public.online_games (status, variant, clock_initial, clock_increment, created_at);
create index if not exists online_games_white on public.online_games (white, status);
create index if not exists online_games_black on public.online_games (black, status);

create table if not exists public.online_ratings (
  user_id uuid references auth.users on delete cascade,
  variant text not null,
  name text,
  rating int not null default 1500,
  games int not null default 0,
  wins int not null default 0, draws int not null default 0, losses int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, variant)
);

alter table public.online_games enable row level security;
alter table public.online_ratings enable row level security;
-- a player reads only their own games (needed for the live updates of the game screen)
drop policy if exists "read games" on public.online_games;
drop policy if exists "read own games" on public.online_games;
create policy "read own games" on public.online_games for select to authenticated
  using ((select auth.uid()) in (white, black, created_by));
drop policy if exists "read ratings" on public.online_ratings;
create policy "read ratings" on public.online_ratings for select to authenticated using (true);
-- no insert/update/delete: every change goes through the functions below. The leaderboard does not show user ids.
revoke all on public.online_games, public.online_ratings from public, anon, authenticated;
grant select on public.online_games to authenticated;
grant select (variant, name, rating, games, wins, draws, losses) on public.online_ratings to authenticated;

-- live updates for the game screen
do $$ begin
  alter publication supabase_realtime add table public.online_games;
exception when duplicate_object then null; when undefined_object then null; end $$;

create or replace function public.og_json(g public.online_games) returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(g) || jsonb_build_object('server_now', now());
$$;

create or replace function public.og_rating(p_user uuid, p_variant text) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select rating from online_ratings where user_id = p_user and variant = p_variant), 1500);
$$;

-- finish a game and update both ratings (Elo)
create or replace function public.og_finish(p_id uuid, p_result text, p_reason text) returns public.online_games
language plpgsql security definer set search_path = public as $$
declare g online_games; rw int; rb int; ew float; sw float; kw int; kb int; gw int; gb int;
begin
  select * into g from online_games where id = p_id for update;
  if g.status <> 'active' then return g; end if;
  update online_games set status = 'finished', result = p_result, reason = p_reason, draw_offer = null, updated_at = now() where id = p_id returning * into g;
  if g.rated and g.white is not null and g.black is not null and g.ply >= 2 then
    rw := og_rating(g.white, g.variant); rb := og_rating(g.black, g.variant);
    gw := coalesce((select games from online_ratings where user_id = g.white and variant = g.variant), 0);
    gb := coalesce((select games from online_ratings where user_id = g.black and variant = g.variant), 0);
    kw := case when gw < 20 then 40 else 20 end; kb := case when gb < 20 then 40 else 20 end;
    ew := 1 / (1 + power(10, (rb - rw) / 400.0));
    sw := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    insert into online_ratings (user_id, variant, name, rating, games, wins, draws, losses)
      values (g.white, g.variant, g.white_name, round(rw + kw * (sw - ew)), 1, (sw = 1)::int, (sw = 0.5)::int, (sw = 0)::int)
      on conflict (user_id, variant) do update set rating = round(rw + kw * (sw - ew)), games = online_ratings.games + 1, name = excluded.name,
        wins = online_ratings.wins + (sw = 1)::int, draws = online_ratings.draws + (sw = 0.5)::int, losses = online_ratings.losses + (sw = 0)::int, updated_at = now();
    insert into online_ratings (user_id, variant, name, rating, games, wins, draws, losses)
      values (g.black, g.variant, g.black_name, round(rb + kb * ((1 - sw) - (1 - ew))), 1, (sw = 0)::int, (sw = 0.5)::int, (sw = 1)::int)
      on conflict (user_id, variant) do update set rating = round(rb + kb * ((1 - sw) - (1 - ew))), games = online_ratings.games + 1, name = excluded.name,
        wins = online_ratings.wins + (sw = 0)::int, draws = online_ratings.draws + (sw = 0.5)::int, losses = online_ratings.losses + (sw = 1)::int, updated_at = now();
  end if;
  return g;
end $$;

-- a player deleted their account (the seat becomes empty): their name goes too, and a game that was not finished stops
create or replace function public.og_forget() returns trigger language plpgsql set search_path = public as $$
begin
  if old.white is not null and new.white is null then
    new.white_name := 'Deleted player'; if new.created_by = old.white then new.created_by := null; end if;
  end if;
  if old.black is not null and new.black is null then
    new.black_name := 'Deleted player'; if new.created_by = old.black then new.created_by := null; end if;
  end if;
  if new.status in ('waiting', 'invite', 'active') and ((old.white is not null and new.white is null) or (old.black is not null and new.black is null)) then
    new.status := 'aborted'; new.reason := 'player left'; new.draw_offer := null; new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists og_forget on public.online_games;
create trigger og_forget before update on public.online_games for each row execute function public.og_forget();

-- the player's colour in a game, or null
create or replace function public.og_color(g public.online_games) returns text language sql stable set search_path = public as $$
  select case when g.white = auth.uid() then 'w' when g.black = auth.uid() then 'b' else null end;
$$;

-- remaining time of the side to move, now
create or replace function public.og_left(g public.online_games) returns bigint language sql stable set search_path = public as $$
  select case when g.ply < 2 or g.last_move_at is null then (case when g.ply % 2 = 0 then g.white_ms else g.black_ms end)
    else (case when g.ply % 2 = 0 then g.white_ms else g.black_ms end) - (extract(epoch from (now() - g.last_move_at)) * 1000)::bigint end;
$$;

-- report and block: a blocked player is never matched with you again and cannot use your invites (both ways)
create table if not exists public.online_blocks (
  blocker uuid not null references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  name text, created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
-- the owner of the app reads the reports in Supabase -> Table Editor -> online_reports
create table if not exists public.online_reports (
  id bigint generated always as identity primary key,
  game_id uuid references public.online_games on delete set null,
  reporter uuid references auth.users on delete set null,
  reported uuid references auth.users on delete cascade,
  reported_name text, reason text not null, handled boolean not null default false, created_at timestamptz not null default now(),
  unique (game_id, reporter)
);
alter table public.online_blocks enable row level security;
alter table public.online_reports enable row level security;
revoke all on public.online_blocks, public.online_reports from public, anon, authenticated;

create or replace function public.og_blocked(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from online_blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
create or replace function public.og_blocks() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', blocked, 'name', name) order by created_at desc), '[]'::jsonb) from online_blocks where blocker = auth.uid();
$$;
create or replace function public.og_block(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid(); opp uuid;
begin
  if me is null then raise exception 'sign in first'; end if;
  select * into g from online_games where id = p_id and (white = me or black = me);
  opp := case when g.white = me then g.black else g.white end;
  if opp is null or opp = me then raise exception 'no player to block'; end if;
  insert into online_blocks (blocker, blocked, name) values (me, opp, case when g.white = me then g.black_name else g.white_name end) on conflict do nothing;
  return og_blocks();
end $$;
create or replace function public.og_unblock(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  delete from online_blocks where blocker = auth.uid() and blocked = p_user;
  return og_blocks();
end $$;
create or replace function public.og_report(p_id uuid, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid(); opp uuid;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_reason is null or p_reason not in ('name', 'cheating', 'behaviour') then raise exception 'bad reason'; end if;
  select * into g from online_games where id = p_id and (white = me or black = me);
  opp := case when g.white = me then g.black else g.white end;
  if opp is null or opp = me then raise exception 'no player to report'; end if;
  insert into online_reports (game_id, reporter, reported, reported_name, reason) values (p_id, me, opp, case when g.white = me then g.black_name else g.white_name end, p_reason)
    on conflict (game_id, reporter) do update set reason = excluded.reason;
end $$;

-- quick match: join a waiting player with the same settings, or wait for one
create or replace function public.og_quick(p_variant text, p_initial int, p_increment int, p_name text, p_fen text default null, p_rated boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid(); flip boolean := random() < 0.5;
begin
  if me is null then raise exception 'sign in first'; end if;
  p_rated := false; -- friendly games only, until the server itself can check who won
  if p_initial < 60 or p_initial > 7200 or p_increment < 0 or p_increment > 180 then raise exception 'bad clock'; end if;
  select * into g from online_games where status = 'active' and (white = me or black = me) and updated_at > now() - interval '3 hours' order by created_at desc limit 1;
  if found then return og_json(g); end if;
  delete from online_games where created_by = me and status = 'waiting';
  select * into g from online_games
    where status = 'waiting' and variant = p_variant and clock_initial = p_initial and clock_increment = p_increment and rated = p_rated
      and created_by <> me and created_at > now() - interval '10 minutes' and not og_blocked(me, created_by)
    order by created_at limit 1 for update skip locked;
  if found then
    update online_games set
      white = case when flip then me else white end, white_name = case when flip then left(p_name, 40) else white_name end,
      black = case when flip then white else me end, black_name = case when flip then white_name else left(p_name, 40) end,
      status = 'active', white_ms = p_initial * 1000, black_ms = p_initial * 1000, last_move_at = now(), updated_at = now()
      where id = g.id returning * into g;
    update online_games set white_rating = og_rating(white, variant), black_rating = og_rating(black, variant) where id = g.id returning * into g;
    return og_json(g);
  end if;
  insert into online_games (variant, initial_fen, white, white_name, clock_initial, clock_increment, status, rated)
    values (p_variant, p_fen, me, left(p_name, 40), p_initial, p_increment, 'waiting', p_rated) returning * into g;
  return og_json(g);
end $$;

-- invite a friend: returns the game; share its id as a link
create or replace function public.og_invite(p_variant text, p_initial int, p_increment int, p_color text, p_name text, p_fen text default null, p_rated boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid(); c text := coalesce(p_color, case when random() < 0.5 then 'w' else 'b' end);
begin
  if me is null then raise exception 'sign in first'; end if;
  p_rated := false; -- friendly games only, until the server itself can check who won
  if p_initial < 60 or p_initial > 7200 or p_increment < 0 or p_increment > 180 then raise exception 'bad clock'; end if;
  delete from online_games where created_by = me and status = 'invite' and created_at < now() - interval '1 day';
  insert into online_games (variant, initial_fen, white, white_name, black, black_name, clock_initial, clock_increment, status, rated, creator_color)
    values (p_variant, p_fen, case when c = 'w' then me end, case when c = 'w' then left(p_name, 40) end,
      case when c = 'b' then me end, case when c = 'b' then left(p_name, 40) end, p_initial, p_increment, 'invite', p_rated, c)
    returning * into g;
  return og_json(g);
end $$;

create or replace function public.og_join(p_id uuid, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  select * into g from online_games where id = p_id for update;
  if not found or g.status = 'waiting' then raise exception 'game not found'; end if;
  if g.white = me or g.black = me then return og_json(g); end if;
  -- an invite works for one friend only; nobody else can look into the game with the same link
  if g.status <> 'invite' then raise exception 'this invite was already used, ask your friend for a new link'; end if;
  if og_blocked(me, coalesce(g.white, g.black)) then raise exception 'you cannot join this game'; end if;
  update online_games set
    white = coalesce(white, me), white_name = coalesce(white_name, left(p_name, 40)),
    black = coalesce(black, case when white is null then black else me end),
    black_name = coalesce(black_name, case when white is null then black_name else left(p_name, 40) end),
    status = 'active', white_ms = clock_initial * 1000, black_ms = clock_initial * 1000, last_move_at = now(), updated_at = now()
    where id = p_id returning * into g;
  update online_games set white_rating = og_rating(white, variant), black_rating = og_rating(black, variant) where id = p_id returning * into g;
  return og_json(g);
end $$;

create or replace function public.og_get(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid();
begin
  select * into g from online_games where id = p_id;
  if not found or me is null or not coalesce(me = g.white or me = g.black or me = g.created_by, false) then raise exception 'game not found'; end if;
  -- the side to move ran out of time: end the game for both players
  -- nobody made the first move within 2 minutes: the game is aborted (no rating change)
  if g.status = 'active' and g.ply < 2 and g.last_move_at < now() - interval '2 minutes' then
    update online_games set status = 'aborted', reason = 'no first move', updated_at = now() where id = g.id returning * into g;
  end if;
  if g.status = 'active' and og_left(g) <= 0 then
    g := og_finish(g.id, case when g.ply % 2 = 0 then '0-1' else '1-0' end, 'time');
  end if;
  return og_json(g);
end $$;

-- play a move. p_ply must equal the current number of moves (so a move is never applied twice).
-- p_result/p_reason: set when this move ends the game (checkmate, variant win, stalemate…), as both apps work out
create or replace function public.og_move(p_id uuid, p_ply int, p_uci text, p_result text default null, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; c text; left_ms bigint;
begin
  select * into g from online_games where id = p_id for update;
  if not found then raise exception 'game not found'; end if;
  c := og_color(g);
  if c is null then raise exception 'not your game'; end if;
  if g.status <> 'active' then return og_json(g); end if;
  if g.ply <> p_ply or (case when g.ply % 2 = 0 then 'w' else 'b' end) <> c then return og_json(g); end if;
  if p_uci !~ '^([a-h][1-8][a-h][1-8][qrbnk]?|[PNBRQ]@[a-h][1-8])$' then raise exception 'bad move'; end if;
  left_ms := og_left(g);
  if left_ms <= 0 then g := og_finish(g.id, case when c = 'w' then '0-1' else '1-0' end, 'time'); return og_json(g); end if;
  update online_games set
    moves = trim(moves || ' ' || p_uci), ply = ply + 1, last_move_at = now(), updated_at = now(),
    white_ms = case when c = 'w' then (case when g.ply < 2 then white_ms else left_ms end) + clock_increment * 1000 else white_ms end,
    black_ms = case when c = 'b' then (case when g.ply < 2 then black_ms else left_ms end) + clock_increment * 1000 else black_ms end,
    draw_offer = case when draw_offer = c then draw_offer else null end
    where id = p_id returning * into g;
  if p_result in ('1-0', '0-1', '1/2-1/2') then g := og_finish(g.id, p_result, left(coalesce(p_reason, ''), 40)); end if;
  return og_json(g);
end $$;

create or replace function public.og_resign(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; c text;
begin
  select * into g from online_games where id = p_id;
  c := og_color(g); if c is null then raise exception 'not your game'; end if;
  if g.status = 'active' and g.ply < 2 then
    update online_games set status = 'aborted', reason = 'aborted', updated_at = now() where id = p_id returning * into g;
  else g := og_finish(p_id, case when c = 'w' then '0-1' else '1-0' end, 'resignation'); end if;
  return og_json(g);
end $$;

-- offer a draw, or accept the opponent's offer
create or replace function public.og_draw(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; c text;
begin
  select * into g from online_games where id = p_id for update;
  c := og_color(g); if c is null then raise exception 'not your game'; end if;
  if g.status <> 'active' then return og_json(g); end if;
  if g.draw_offer is not null and g.draw_offer <> c then g := og_finish(p_id, '1/2-1/2', 'agreement');
  else update online_games set draw_offer = c, updated_at = now() where id = p_id returning * into g; end if;
  return og_json(g);
end $$;

create or replace function public.og_decline_draw(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games;
begin
  update online_games set draw_offer = null, updated_at = now() where id = p_id and (white = auth.uid() or black = auth.uid()) and status = 'active' returning * into g;
  return og_json(g);
end $$;

-- cancel a seek or an unused invite
create or replace function public.og_cancel(p_id uuid) returns void language sql security definer set search_path = public as $$
  delete from online_games where id = p_id and created_by = auth.uid() and status in ('waiting', 'invite');
$$;

-- the signed-in player's open games (newest first)
create or replace function public.og_mine() returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(og_json(g) order by g.created_at desc), '[]'::jsonb) from (
    select * from online_games where (white = auth.uid() or black = auth.uid() or created_by = auth.uid())
      and (status in ('active', 'invite', 'waiting') or updated_at > now() - interval '2 days') order by created_at desc limit 20) g;
$$;

-- only signed-in players can call the game functions; the helpers are for the functions themselves
revoke all on function public.og_forget(), public.og_finish(uuid, text, text), public.og_json(public.online_games), public.og_color(public.online_games), public.og_left(public.online_games),
  public.og_rating(uuid, text), public.og_quick(text, int, int, text, text, boolean), public.og_invite(text, int, int, text, text, text, boolean), public.og_join(uuid, text),
  public.og_get(uuid), public.og_move(uuid, int, text, text, text), public.og_resign(uuid), public.og_draw(uuid), public.og_decline_draw(uuid),
  public.og_cancel(uuid), public.og_mine() from public, anon, authenticated;
grant execute on function public.og_quick(text, int, int, text, text, boolean), public.og_invite(text, int, int, text, text, text, boolean), public.og_join(uuid, text),
  public.og_get(uuid), public.og_move(uuid, int, text, text, text), public.og_resign(uuid), public.og_draw(uuid), public.og_decline_draw(uuid),
  public.og_cancel(uuid), public.og_mine() to authenticated;
revoke all on function public.og_blocked(uuid, uuid), public.og_blocks(), public.og_block(uuid), public.og_unblock(uuid), public.og_report(uuid, text) from public, anon, authenticated;
grant execute on function public.og_blocks(), public.og_block(uuid), public.og_unblock(uuid), public.og_report(uuid, text) to authenticated;
