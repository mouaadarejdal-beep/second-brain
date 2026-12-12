create function public.record_alarm_wake(p_session uuid, p_wake timestamptz, p_zone text)
returns void language plpgsql security invoker set search_path = '' as $$
declare v_sleep public.sleep_entries%rowtype;
declare v_owner uuid := auth.uid();
begin
  select * into v_sleep from public.sleep_entries where id = p_session and user_id = v_owner for update;
  if not found then raise exception 'The original bedtime is unavailable'; end if;
  if v_sleep.wake_at is not null then return; end if;
  if p_wake <= v_sleep.bedtime_at then raise exception 'Wake time must be after bedtime'; end if;
  update public.sleep_entries set
    wake_at = p_wake, wake_date = (p_wake at time zone p_zone)::date, wake_zone = p_zone,
    source = 'alarm', alarm_session_id = p_session, updated_at = now()
  where id = p_session and user_id = v_owner;
end;
$$;

revoke all on function public.record_alarm_wake(uuid, timestamptz, text) from public, anon;
grant execute on function public.record_alarm_wake(uuid, timestamptz, text) to authenticated;
