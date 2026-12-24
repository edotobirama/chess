-- WAY BACK for number 7 (24 Dec 2026): stops removing the player's name from old games when an account is deleted.
drop trigger if exists og_forget on public.online_games;
drop function if exists public.og_forget();
