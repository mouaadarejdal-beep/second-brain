create table public.sport_types (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (nullif(trim(name), '') is not null),
  icon_key text not null check (icon_key in ('football', 'gym', 'run', 'bike', 'other')),
  preset text check (preset in ('football', 'gym')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, preset)
);

create table public.sport_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sport_type_id uuid not null,
  sport_date date not null,
  duration_minutes integer check (duration_minutes > 0 and duration_minutes <= 1440),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (user_id, sport_type_id) references public.sport_types(user_id, id)
);

alter table public.calendar_events add column activity_kind text check (activity_kind in ('study', 'sports'));
create index sport_sessions_by_day on public.sport_sessions(user_id, sport_date);

alter table public.sport_types enable row level security;
alter table public.sport_sessions enable row level security;
create policy "own sport types" on public.sport_types for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sport sessions" on public.sport_sessions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.sport_types, public.sport_sessions to authenticated;

create function public.log_sport(p_id uuid, p_type uuid, p_date date, p_created timestamptz, p_preset text)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_type uuid := p_type;
declare v_owner uuid := auth.uid();
begin
  if p_preset is not null then
    insert into public.sport_types(id, user_id, name, icon_key, preset)
    values (p_type, v_owner, case when p_preset = 'football' then 'Football' else 'Gym' end, p_preset, p_preset)
    on conflict (user_id, preset) do nothing;
    select id into v_type from public.sport_types where user_id = v_owner and preset = p_preset;
  end if;
  if not exists (select 1 from public.sport_types where user_id = v_owner and id = v_type and archived_at is null) then
    raise exception 'This sport is unavailable';
  end if;
  insert into public.sport_sessions(id, user_id, sport_type_id, sport_date, created_at)
  values (p_id, v_owner, v_type, p_date, p_created)
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.log_sport(uuid, uuid, date, timestamptz, text) from public, anon;
grant execute on function public.log_sport(uuid, uuid, date, timestamptz, text) to authenticated;
