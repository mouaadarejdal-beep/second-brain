create table public.sleep_entries (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  bedtime_at timestamptz not null,
  wake_at timestamptz,
  wake_date date,
  wake_zone text not null,
  source text not null check (source in ('manual', 'alarm')),
  alarm_session_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, wake_date),
  unique (user_id, alarm_session_id),
  check ((wake_at is null and wake_date is null) or (wake_at is not null and wake_at > bedtime_at and wake_date is not null)),
  check (source = 'manual' or alarm_session_id is not null)
);

alter table public.sleep_entries enable row level security;
create policy "own sleep entries" on public.sleep_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.sleep_entries to authenticated;
