-- Second Brain — initial schema.
-- Run in the Supabase SQL editor (or `supabase db push`). Single-user app:
-- every table is scoped by user_id = auth.uid() through RLS; user_id is
-- defaulted server-side so the client never sends it.

-- ---------- tables ----------

create table public.tags (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text not null,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  notes text,
  scheduled_date date not null,
  done boolean not null default false,
  done_at timestamptz,
  tag_id uuid references public.tags (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.ideas (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null,
  captured_date date not null default current_date,
  tag_id uuid references public.tags (id) on delete set null,
  converted_task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.daily_logs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  mood text check (mood in ('rough', 'ok', 'good', 'great')),
  reflected_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create table public.attachments (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid not null,
  parent_type text not null check (parent_type in ('task', 'idea')),
  file_url text not null default '',
  file_name text not null,
  file_type text not null,
  size bigint not null default 0,
  created_at timestamptz not null default now()
);

create index tasks_by_day on public.tasks (user_id, scheduled_date);
create index ideas_by_day on public.ideas (user_id, captured_date);
create index attachments_by_parent on public.attachments (user_id, parent_id);

-- ---------- row-level security ----------

alter table public.tags enable row level security;
alter table public.tasks enable row level security;
alter table public.ideas enable row level security;
alter table public.daily_logs enable row level security;
alter table public.attachments enable row level security;

create policy "own tags" on public.tags for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tasks" on public.tasks for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own ideas" on public.ideas for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own daily_logs" on public.daily_logs for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own attachments" on public.attachments for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- idea -> task conversion (single transaction) ----------

create or replace function public.convert_idea(
  p_idea_id uuid,
  p_task_id uuid,
  p_scheduled_date date
) returns void
language plpgsql
security invoker
as $$
declare
  v_idea public.ideas%rowtype;
begin
  select * into v_idea from public.ideas where id = p_idea_id;
  if not found then
    raise exception 'idea not found';
  end if;

  insert into public.tasks (id, title, scheduled_date, tag_id)
  values (p_task_id, v_idea.content, p_scheduled_date, v_idea.tag_id);

  update public.ideas set converted_task_id = p_task_id where id = p_idea_id;
end;
$$;

grant execute on function public.convert_idea to authenticated;

-- ---------- storage (attachments live under files/<user_id>/...) ----------

insert into storage.buckets (id, name, public)
values ('files', 'files', false)
on conflict (id) do nothing;

create policy "own files select" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files update" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
