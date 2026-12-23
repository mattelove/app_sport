-- app_sport : structure et sécurité de la base.
-- À coller dans l'éditeur SQL de Supabase. Peut être relancé sans erreur ni perte de données.
-- Attention : relancer ce script ne modifie pas les colonnes d'une table déjà créée.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- « unique (id, user_id) » sert de cible aux clés étrangères composées :
-- une ligne ne peut être reliée qu'à des lignes du même utilisateur.
-- ---------------------------------------------------------------------------

create table if not exists public.exercises (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  name       text not null,
  aliases    text[] not null default '{}',
  measure    text not null check (measure in ('reps', 'secondes')),
  unique (id, user_id)
);

create table if not exists public.sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at         timestamptz not null default now(),
  date               date not null,
  name               text not null,
  status             text not null check (status in ('faite', 'prevue')),
  note               text,
  planned_session_id uuid,
  unique (id, user_id),
  -- Seule une séance faite peut venir d'une séance prévue.
  check (planned_session_id is null or status = 'faite'),
  -- Supprimer la séance prévue vide ce lien, sans toucher à user_id.
  foreign key (planned_session_id, user_id)
    references public.sessions (id, user_id) on delete set null (planned_session_id)
);

create table if not exists public.session_exercises (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at     timestamptz not null default now(),
  session_id     uuid not null,
  exercise_id    uuid not null,
  position       integer not null,
  format         text not null default 'classique' check (format in ('classique', 'emom')),
  superset_group integer,
  note           text,
  unique (id, user_id),
  unique (session_id, position),
  foreign key (session_id, user_id)
    references public.sessions (id, user_id) on delete cascade,
  -- Supprimer un exercice utilisé dans une séance est refusé.
  foreign key (exercise_id, user_id)
    references public.exercises (id, user_id) on delete no action
);

create table if not exists public.sets (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at          timestamptz not null default now(),
  session_exercise_id uuid not null,
  position            integer not null check (position >= 0),
  reps                integer check (reps >= 0),
  seconds             integer check (seconds >= 0),
  -- Lest uniquement, jamais le poids du corps.
  weight_kg           numeric not null default 0 check (weight_kg >= 0),
  unique (session_exercise_id, position),
  -- Exactement une des deux colonnes est remplie.
  check (num_nonnulls(reps, seconds) = 1),
  foreign key (session_exercise_id, user_id)
    references public.session_exercises (id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Index : un par clé étrangère
-- ---------------------------------------------------------------------------

-- Nom unique par utilisateur, sans tenir compte des majuscules.
-- Sert aussi d'index à la clé étrangère user_id.
create unique index if not exists exercises_user_id_name_key
  on public.exercises (user_id, lower(name));

create index if not exists sessions_user_id_idx
  on public.sessions (user_id);
create index if not exists sessions_planned_session_id_idx
  on public.sessions (planned_session_id, user_id);

create index if not exists session_exercises_user_id_idx
  on public.session_exercises (user_id);
create index if not exists session_exercises_session_id_idx
  on public.session_exercises (session_id, user_id);
create index if not exists session_exercises_exercise_id_idx
  on public.session_exercises (exercise_id, user_id);

create index if not exists sets_user_id_idx
  on public.sets (user_id);
create index if not exists sets_session_exercise_id_idx
  on public.sets (session_exercise_id, user_id);

-- ---------------------------------------------------------------------------
-- Sécurité : chacun ne voit et ne modifie que ses propres lignes
-- ---------------------------------------------------------------------------

alter table public.exercises         enable row level security;
alter table public.sessions          enable row level security;
alter table public.session_exercises enable row level security;
alter table public.sets              enable row level security;

-- « for all » couvre lire, ajouter, modifier et supprimer.
drop policy if exists "Ses propres lignes" on public.exercises;
create policy "Ses propres lignes" on public.exercises
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Ses propres lignes" on public.sessions;
create policy "Ses propres lignes" on public.sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Ses propres lignes" on public.session_exercises;
create policy "Ses propres lignes" on public.session_exercises
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Ses propres lignes" on public.sets;
create policy "Ses propres lignes" on public.sets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Droits explicites : rien sans connexion, le strict nécessaire une fois connecté.
revoke all on public.exercises, public.sessions, public.session_exercises, public.sets
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.exercises, public.sessions, public.session_exercises, public.sets
  to authenticated;

commit;
