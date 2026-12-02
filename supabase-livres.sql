-- Écrivains et livres — à coller dans Supabase → SQL Editor → New query → Run
-- Sans risque : n'efface rien et peut être exécuté plusieurs fois.
-- Vos extraits et vos mots existants sont rattachés automatiquement par l'app à leur écrivain et à leur livre
-- (au prochain lancement, une fois ce script exécuté).

-- 1. Écrivains
create table if not exists public.auteurs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,          -- nom tel que saisi (ex. « Victor Hugo » ou « Hugo, Victor »)
  name_key    text not null,          -- nom normalisé calculé par l'app : « Victor Hugo » = « Hugo, Victor »
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, name_key)
);
alter table public.auteurs enable row level security;

-- 2. Livres
create table if not exists public.livres (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  auteur_id   uuid references public.auteurs (id) on delete set null,
  title       text not null,
  title_key   text not null,          -- titre normalisé (sans accents ni majuscules)
  year        integer,                -- année de parution
  status      text not null default 'en_cours' check (status in ('a_lire', 'en_cours', 'lu')),
  started_on  date,                   -- commencé le
  finished_on date,                   -- fini le
  rating      smallint check (rating between 1 and 5),
  review      text default '',        -- avis personnel
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.livres enable row level security;

-- Photo de la couverture (ajoutée en novembre 2026 ; sans effet si elle existe déjà).
-- Les photos sont rangées dans l'espace privé « extraits », dans le dossier de chaque utilisateur.
alter table public.livres add column if not exists cover_path  text;
alter table public.livres add column if not exists cover_thumb text;
-- 4e de couverture (verso)
alter table public.livres add column if not exists back_path   text;
alter table public.livres add column if not exists back_thumb  text;
-- Thèmes / tags du livre (saisis à la main)
alter table public.livres add column if not exists tags text[] not null default '{}';
-- Pays du livre (un ou plusieurs)
alter table public.livres add column if not exists pays text[] not null default '{}';

-- Un même titre n'existe qu'une fois par écrivain (et une fois sans écrivain)
create unique index if not exists livres_titre_auteur on public.livres (user_id, auteur_id, title_key) where auteur_id is not null;
create unique index if not exists livres_titre_seul on public.livres (user_id, title_key) where auteur_id is null;
create index if not exists livres_auteur_idx on public.livres (auteur_id);

-- 3. Lien des extraits et des mots vers leur écrivain et leur livre
alter table public.extraits add column if not exists auteur_id uuid references public.auteurs (id) on delete set null;
alter table public.extraits add column if not exists livre_id  uuid references public.livres (id) on delete set null;
create index if not exists extraits_livre_idx on public.extraits (livre_id);
create index if not exists extraits_auteur_idx on public.extraits (auteur_id);

-- Mots : seulement si la liste de mots est activée (supabase-mots.sql) — si vous l'activez plus tard, réexécutez ce script
do $$
begin
  if to_regclass('public.mots') is not null then
    alter table public.mots add column if not exists auteur_id uuid references public.auteurs (id) on delete set null;
    alter table public.mots add column if not exists livre_id  uuid references public.livres (id) on delete set null;
    create index if not exists mots_livre_idx on public.mots (livre_id);
    create index if not exists mots_auteur_idx on public.mots (auteur_id);
  end if;
end $$;

-- 4. Sécurité : chaque utilisateur ne voit et ne modifie que ses propres écrivains et livres

drop policy if exists "auteurs_proprietaire" on public.auteurs;
create policy "auteurs_proprietaire" on public.auteurs
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "livres_proprietaire" on public.livres;
create policy "livres_proprietaire" on public.livres
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 5. Compte administrateur (seulement si supabase-admin.sql a été exécuté) : lecture seule
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'is_admin') then
    execute 'drop policy if exists "auteurs_admin_lecture" on public.auteurs';
    execute 'create policy "auteurs_admin_lecture" on public.auteurs for select to authenticated using (public.is_admin())';
    execute 'drop policy if exists "livres_admin_lecture" on public.livres';
    execute 'create policy "livres_admin_lecture" on public.livres for select to authenticated using (public.is_admin())';
  end if;
end $$;

-- Vérification : doit afficher « auteurs » et « livres »
select table_name from information_schema.tables where table_schema = 'public' and table_name in ('auteurs', 'livres');
