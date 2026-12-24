-- WAY BACK for number 10 (24 Dec 2026): removes report and block. This also deletes the saved blocks and reports.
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
      and created_by <> me and created_at > now() - interval '10 minutes'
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

create or replace function public.og_join(p_id uuid, p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  select * into g from online_games where id = p_id for update;
  if not found or g.status = 'waiting' then raise exception 'game not found'; end if;
  if g.white = me or g.black = me then return og_json(g); end if;
  -- an invite works for one friend only; nobody else can look into the game with the same link
  if g.status <> 'invite' then raise exception 'this invite was already used, ask your friend for a new link'; end if;
  update online_games set
    white = coalesce(white, me), white_name = coalesce(white_name, left(p_name, 40)),
    black = coalesce(black, case when white is null then black else me end),
    black_name = coalesce(black_name, case when white is null then black_name else left(p_name, 40) end),
    status = 'active', white_ms = clock_initial * 1000, black_ms = clock_initial * 1000, last_move_at = now(), updated_at = now()
    where id = p_id returning * into g;
  update online_games set white_rating = og_rating(white, variant), black_rating = og_rating(black, variant) where id = p_id returning * into g;
  return og_json(g);
end $$;
drop function if exists public.og_blocks(), public.og_block(uuid), public.og_unblock(uuid), public.og_report(uuid, text), public.og_blocked(uuid, uuid);
drop table if exists public.online_reports, public.online_blocks;
