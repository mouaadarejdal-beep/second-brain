create table public.workspace_preferences (
  id uuid primary key,
  user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  report_zone text not null,
  goals jsonb not null check (jsonb_typeof(goals) = 'object'),
  days_off jsonb not null default '{}'::jsonb check (jsonb_typeof(days_off) = 'object'),
  check (id = user_id)
);

alter table public.workspace_preferences enable row level security;
create policy "own workspace preferences" on public.workspace_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.workspace_preferences to authenticated;
