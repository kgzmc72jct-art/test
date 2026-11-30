-- Biographies d'auteurs validées — à coller dans Supabase → SQL Editor → New query → Run (une seule fois)
-- Sans risque : ne modifie ni les extraits ni les mots, et peut être exécuté plusieurs fois.

create table if not exists public.bios (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_key  text not null,          -- nom de l'auteur normalisé (sans accents ni majuscules)
  author      text default '',        -- nom tel qu'affiché, pour information
  bio         text not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, author_key)
);

-- Chaque utilisateur ne voit et ne modifie que ses propres bios
alter table public.bios enable row level security;

drop policy if exists "bios_proprietaire" on public.bios;
create policy "bios_proprietaire" on public.bios
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Date d'ajout de chaque bio, pour le rapport mensuel (ajoutée en novembre 2026 ; sans effet si elle existe déjà).
-- Les bios déjà validées reprennent leur date de validation.
alter table public.bios add column if not exists created_at timestamptz;
update public.bios set created_at = updated_at where created_at is null;
alter table public.bios alter column created_at set default now();
