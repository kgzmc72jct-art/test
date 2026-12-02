-- Jeux (« Quel livre ? », « Quel auteur ? », « Quelle définition ? », « Quel mot ? », « Mot manquant ») : score et limite de 5 questions par jour et par jeu
-- À coller dans Supabase → SQL Editor → New query → Run.
-- Sans risque : ne modifie ni les extraits ni les mots, et peut être exécuté plusieurs fois.

-- Une ligne par question jouée
create table if not exists public.jeux (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game       text not null,
  correct    boolean not null,
  points     integer not null check (points in (3, -3)),
  played_on  date not null,            -- jour de la partie (date du téléphone)
  created_at timestamptz not null default now()
);

-- Jeux autorisés (« auteur » ajouté en novembre 2026, « mot » et « phrase » en décembre 2026)
alter table public.jeux drop constraint if exists jeux_game_check;
alter table public.jeux add constraint jeux_game_check check (game in ('livre', 'auteur', 'definition', 'mot', 'phrase'));

create index if not exists jeux_user_idx on public.jeux (user_id, played_on);

-- Chaque utilisateur voit ses parties et peut en ajouter, mais ne peut ni les modifier ni les effacer
alter table public.jeux enable row level security;

drop policy if exists "jeux_lecture" on public.jeux;
create policy "jeux_lecture" on public.jeux
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "jeux_ajout" on public.jeux;
create policy "jeux_ajout" on public.jeux
  for insert to authenticated
  with check (user_id = auth.uid() and played_on between current_date - 1 and current_date + 1);

-- Limite de 5 questions par jour et par jeu, et points calculés ici (+3 réussi, -3 raté)
create or replace function public.jeux_limite()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.jeux
      where user_id = new.user_id and game = new.game and played_on = new.played_on) >= 5 then
    raise exception 'Limite de 5 questions par jour atteinte';
  end if;
  new.points := case when new.correct then 3 else -3 end;
  return new;
end;
$$;

drop trigger if exists jeux_limite on public.jeux;
create trigger jeux_limite before insert on public.jeux
  for each row execute function public.jeux_limite();
