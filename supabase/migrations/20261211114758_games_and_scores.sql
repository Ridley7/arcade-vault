create table public.games (
  id text primary key check (id ~ '^[a-z0-9-]+$'), -- mismo slug que app/data/games.ts
  title text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id bigint generated always as identity primary key,
  game_id text not null references public.games (id),
  name text not null check (name ~ '^[A-Z0-9_-]{1,10}$'),
  score integer not null check (score between 0 and 99999999),
  created_at timestamptz not null default now()
);

create index scores_ranking_idx on public.scores (game_id, score desc, created_at);

insert into public.games (id, title) values ('asteroids', 'ASTEROIDS');

-- Mejor marca por nombre. Empate de puntuación: gana la más antigua.
create view public.leaderboard with (security_invoker = true) as
  select distinct on (game_id, name) game_id, name, score, created_at
  from public.scores
  order by game_id, name, score desc, created_at;

-- RLS
alter table public.games enable row level security;
alter table public.scores enable row level security;

create policy "games: lectura pública" on public.games
  for select to anon, authenticated using (true);

create policy "scores: lectura pública" on public.scores
  for select to anon, authenticated using (true);

create policy "scores: inserción pública" on public.scores
  for insert to anon, authenticated
  with check (exists (select 1 from public.games g where g.id = game_id));

-- Privilegios: Supabase concede todo por defecto a anon/authenticated; se restringe.
revoke all on public.games from anon, authenticated;
revoke all on public.scores from anon, authenticated;
revoke all on public.leaderboard from anon, authenticated;

grant select on public.games to anon, authenticated;
grant select on public.scores to anon, authenticated;
grant insert (game_id, name, score) on public.scores to anon, authenticated;
grant select on public.leaderboard to anon, authenticated;
