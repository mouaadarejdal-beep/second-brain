alter table public.tasks
  add column due_date date,
  add column completion_date date,
  add column routine_date date;

with occurrences as (
  select id, scheduled_date, row_number() over (
    partition by user_id, routine_id, scheduled_date order by created_at, id
  ) as occurrence
  from public.tasks where routine_id is not null
)
update public.tasks t set routine_date = o.scheduled_date
from occurrences o where t.id = o.id and o.occurrence = 1;

alter table public.tasks
  add unique (user_id, routine_id, routine_date),
  add unique (user_id, id);

create table public.calendar_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text,
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  event_zone text not null,
  event_date date not null,
  task_id uuid,
  created_at timestamptz not null default now(),
  unique (task_id),
  foreign key (user_id, task_id) references public.tasks(user_id, id) on delete cascade,
  check (task_id is not null or nullif(trim(title), '') is not null)
);

create index calendar_events_by_date on public.calendar_events(user_id, event_date);
alter table public.calendar_events enable row level security;
create policy "own calendar events" on public.calendar_events for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.calendar_events to authenticated;

create function public.schedule_task(p_id uuid, p_patch jsonb, p_event jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_owner uuid := auth.uid();
begin
  update public.tasks
  set title = trim(p_patch->>'title'), notes = p_patch->>'notes',
      scheduled_date = (p_patch->>'scheduled_date')::date,
      due_date = (p_patch->>'due_date')::date, tag_id = (p_patch->>'tag_id')::uuid
  where user_id = v_owner and id = p_id and nullif(trim(p_patch->>'title'), '') is not null
    and ((p_patch->>'tag_id') is null or exists (
      select 1 from public.tags where id = (p_patch->>'tag_id')::uuid and user_id = v_owner
    ));
  if not found then raise exception 'Task or category is unavailable'; end if;

  if p_event is null or p_event = 'null'::jsonb then
    delete from public.calendar_events where task_id = p_id and user_id = v_owner;
  else
    insert into public.calendar_events (id, user_id, start_at, end_at, event_zone, event_date, task_id)
    values ((p_event->>'id')::uuid, v_owner, (p_event->>'start_at')::timestamptz,
      (p_event->>'end_at')::timestamptz, p_event->>'event_zone', (p_patch->>'scheduled_date')::date, p_id)
    on conflict (task_id) do update
      set start_at = excluded.start_at, end_at = excluded.end_at,
        event_zone = excluded.event_zone, event_date = excluded.event_date;
  end if;
end;
$$;

create function public.set_task_completion(p_id uuid, p_done boolean, p_at timestamptz, p_date date,
  p_expected timestamptz, p_compare boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_task public.tasks%rowtype;
begin
  select * into v_task from public.tasks where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Task is unavailable'; end if;
  if p_compare and p_expected is distinct from v_task.done_at then
    raise exception 'This completion changed. Refresh before undoing it.';
  end if;
  if v_task.done is distinct from p_done then
    update public.tasks set done = p_done, done_at = case when p_done then p_at end,
      completion_date = case when p_done then p_date end where id = p_id and user_id = auth.uid();
  end if;
end;
$$;

revoke all on function public.schedule_task(uuid, jsonb, jsonb) from public, anon;
revoke all on function public.set_task_completion(uuid, boolean, timestamptz, date, timestamptz, boolean) from public, anon;
grant execute on function public.schedule_task(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.set_task_completion(uuid, boolean, timestamptz, date, timestamptz, boolean) to authenticated;
