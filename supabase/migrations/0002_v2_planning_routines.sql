-- Second Brain v2: planning (projects + steps), morning routines, idea
-- scheduling + archives. Run after 0001_init.sql.

-- ---------- ideas: schedule to a calendar day, archive ----------

alter table public.ideas add column scheduled_date date;
alter table public.ideas add column archived_at timestamptz;

-- ---------- tasks: provenance of routine instances ----------

alter table public.tasks add column routine_id uuid;

-- ---------- routines ----------

create table public.routines (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  tag_id uuid references public.tags (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- projects + steps ----------

create table public.projects (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  description text,
  tag_id uuid references public.tags (id) on delete set null,
  target_date date,
  status text not null default 'active' check (status in ('active', 'done')),
  idea_id uuid references public.ideas (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.project_steps (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index project_steps_by_project on public.project_steps (user_id, project_id);

-- ---------- row-level security ----------

alter table public.routines enable row level security;
alter table public.projects enable row level security;
alter table public.project_steps enable row level security;

create policy "own routines" on public.routines for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own projects" on public.projects for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own project_steps" on public.project_steps for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
