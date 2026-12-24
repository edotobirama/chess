-- WAY BACK for number 9 (24 Dec 2026): lets players choose rated games again.
create or replace function public.og_quick(p_variant text, p_initial int, p_increment int, p_name text, p_fen text default null, p_rated boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid(); flip boolean := random() < 0.5;
begin
  if me is null then raise exception 'sign in first'; end if;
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

create or replace function public.og_invite(p_variant text, p_initial int, p_increment int, p_color text, p_name text, p_fen text default null, p_rated boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g online_games; me uuid := auth.uid(); c text := coalesce(p_color, case when random() < 0.5 then 'w' else 'b' end);
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_initial < 60 or p_initial > 7200 or p_increment < 0 or p_increment > 180 then raise exception 'bad clock'; end if;
  delete from online_games where created_by = me and status = 'invite' and created_at < now() - interval '1 day';
  insert into online_games (variant, initial_fen, white, white_name, black, black_name, clock_initial, clock_increment, status, rated, creator_color)
    values (p_variant, p_fen, case when c = 'w' then me end, case when c = 'w' then left(p_name, 40) end,
      case when c = 'b' then me end, case when c = 'b' then left(p_name, 40) end, p_initial, p_increment, 'invite', p_rated, c)
    returning * into g;
  return og_json(g);
end $$;
