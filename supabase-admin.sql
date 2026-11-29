-- Compte administrateur (lecture seule de tous les comptes)
-- À coller dans Supabase → SQL Editor → New query → Run.
-- Sans risque : ne modifie aucune donnée et peut être exécuté plusieurs fois.
-- ⚠️ Remplacez d'abord votre-email@exemple.fr (tout en bas) par l'e-mail de VOTRE compte dans l'app.

-- 1. Liste des administrateurs (invisible depuis l'app : aucune règle d'accès directe)
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

-- 2. « Suis-je administrateur ? »
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 3. L'administrateur peut LIRE (pas modifier ni supprimer) les extraits, mots et photos de tous
drop policy if exists "extraits_admin_lecture" on public.extraits;
create policy "extraits_admin_lecture" on public.extraits
  for select to authenticated using (public.is_admin());

drop policy if exists "mots_admin_lecture" on public.mots;
create policy "mots_admin_lecture" on public.mots
  for select to authenticated using (public.is_admin());

drop policy if exists "photos_admin_lecture" on storage.objects;
create policy "photos_admin_lecture" on storage.objects
  for select to authenticated using (bucket_id = 'extraits' and public.is_admin());

-- Écrivains et livres (si supabase-livres.sql a déjà été exécuté ; sinon ce script-là s'en charge)
do $$
begin
  if to_regclass('public.auteurs') is not null then
    execute 'drop policy if exists "auteurs_admin_lecture" on public.auteurs';
    execute 'create policy "auteurs_admin_lecture" on public.auteurs for select to authenticated using (public.is_admin())';
  end if;
  if to_regclass('public.livres') is not null then
    execute 'drop policy if exists "livres_admin_lecture" on public.livres';
    execute 'create policy "livres_admin_lecture" on public.livres for select to authenticated using (public.is_admin())';
  end if;
end $$;

-- 4. Liste des comptes (vide pour un utilisateur qui n'est pas administrateur)
create or replace function public.admin_comptes()
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, nb_extraits bigint, nb_mots bigint)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.email::text, u.created_at, u.last_sign_in_at,
         (select count(*) from public.extraits e where e.user_id = u.id),
         (select count(*) from public.mots m where m.user_id = u.id)
  from auth.users u
  where public.is_admin()
  order by u.email;
$$;
revoke execute on function public.admin_comptes() from public, anon;
grant execute on function public.admin_comptes() to authenticated;

-- 5. Déclarer VOTRE compte comme administrateur (remplacez l'e-mail)
insert into public.admins (user_id)
select id from auth.users where email = 'votre-email@exemple.fr'
on conflict do nothing;

-- Vérification : doit afficher votre e-mail
select u.email from public.admins a join auth.users u on u.id = a.user_id;
