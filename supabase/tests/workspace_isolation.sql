-- Apply the numbered migrations to a disposable local Supabase instance, then use psql -v ON_ERROR_STOP=1 -f this file.
begin;
insert into auth.users (id, email) values
  ('58b7f670-e13a-40ac-ad02-14b2a276a4e1', 'access-check-a@example.test'),
  ('58b7f670-e13a-40ac-ad02-14b2a276a4e2', 'access-check-b@example.test');

set local role authenticated;
select set_config('request.jwt.claim.sub', '58b7f670-e13a-40ac-ad02-14b2a276a4e1', true);
insert into public.tags (id, name, color) values ('58b7f670-e13a-40ac-ad02-14b2a276a4e3', 'Account A', '#2635BC');
insert into public.tasks (id, title, scheduled_date, tag_id) values
  ('58b7f670-e13a-40ac-ad02-14b2a276a4e4', 'Private task A', current_date, '58b7f670-e13a-40ac-ad02-14b2a276a4e3');
insert into storage.objects (bucket_id, name) values ('files', '58b7f670-e13a-40ac-ad02-14b2a276a4e1/private-a.txt');

select set_config('request.jwt.claim.sub', '58b7f670-e13a-40ac-ad02-14b2a276a4e2', true);
insert into public.tasks (id, title, scheduled_date) values ('58b7f670-e13a-40ac-ad02-14b2a276a4e5', 'Private task B', current_date);
do $$begin
  if exists (select 1 from public.tasks where id = '58b7f670-e13a-40ac-ad02-14b2a276a4e4') then raise exception 'Account B read account A task'; end if;
  if not exists (select 1 from public.tasks where id = '58b7f670-e13a-40ac-ad02-14b2a276a4e5') then raise exception 'Account B cannot read its own task'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'files' and name = '58b7f670-e13a-40ac-ad02-14b2a276a4e1/private-a.txt') then
    raise exception 'Account B read account A attachment';
  end if;
  update public.tasks set title = 'Unexpected update' where id = '58b7f670-e13a-40ac-ad02-14b2a276a4e4';
  if found then raise exception 'Account B updated account A task'; end if;
  begin
    update public.tasks set tag_id = '58b7f670-e13a-40ac-ad02-14b2a276a4e3' where id = '58b7f670-e13a-40ac-ad02-14b2a276a4e5';
    raise exception 'Account B linked account A tag';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.attachments (id, parent_id, parent_type, file_name, file_type) values
      ('58b7f670-e13a-40ac-ad02-14b2a276a4e6', '58b7f670-e13a-40ac-ad02-14b2a276a4e4', 'task', 'private.txt', 'text/plain');
    raise exception 'Account B linked an attachment to account A task';
  exception when foreign_key_violation then null;
  end;
end$$;

select set_config('request.jwt.claim.sub', '58b7f670-e13a-40ac-ad02-14b2a276a4e1', true);
do $$begin
  if exists (select 1 from public.tasks where id = '58b7f670-e13a-40ac-ad02-14b2a276a4e5') then raise exception 'Account A read account B task'; end if;
  if not exists (select 1 from public.tasks where title = 'Private task A' and id = '58b7f670-e13a-40ac-ad02-14b2a276a4e4') then
    raise exception 'Account A task was lost or overwritten';
  end if;
end$$;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$begin
  if exists (select 1 from public.tasks where id in ('58b7f670-e13a-40ac-ad02-14b2a276a4e4', '58b7f670-e13a-40ac-ad02-14b2a276a4e5')) then
    raise exception 'Anonymous role read private tasks';
  end if;
exception when insufficient_privilege then null;
end$$;
rollback;
