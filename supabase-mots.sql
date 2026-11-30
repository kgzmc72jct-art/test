-- Liste de mots (vocabulaire) — à coller dans Supabase → SQL Editor → New query → Run (une seule fois)
-- Sans risque : ne modifie pas la table des extraits, et peut être exécuté plusieurs fois.

create table if not exists public.mots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word        text not null,
  definition  text default '',
  context     text default '',
  author      text default '',
  title       text default '',
  page        text default '',
  read_date   date,
  tags        text[] not null default '{}',
  note        text default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists mots_user_idx on public.mots (user_id, created_at desc);

-- Chaque utilisateur ne voit et ne modifie que ses propres mots
alter table public.mots enable row level security;

drop policy if exists "mots_proprietaire" on public.mots;
create policy "mots_proprietaire" on public.mots
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Langue du mot (ajoutée en novembre 2026 ; sans effet si elle existe déjà)
alter table public.mots add column if not exists language text default '';
