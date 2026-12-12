create table public.focus_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid,
  subject_id uuid,
  mode text not null check (mode in ('work', 'break')),
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at >= start_at),
  focused_seconds integer not null check (focused_seconds between 0 and 1500),
  activity_date date not null,
  activity_zone text not null,
  outcome text not null check (outcome in ('complete', 'early')),
  foreign key (user_id, task_id) references public.tasks(user_id, id) on delete set null (task_id),
  foreign key (user_id, subject_id) references public.study_subjects(user_id, id) on delete set null (subject_id)
);

create index focus_by_day on public.focus_sessions(user_id, activity_date);
alter table public.focus_sessions enable row level security;
create policy "own focus sessions" on public.focus_sessions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.focus_sessions to authenticated;
