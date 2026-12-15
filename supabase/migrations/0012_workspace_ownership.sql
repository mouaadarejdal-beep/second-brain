-- Bind the remaining legacy record relationships to the authenticated workspace.
-- Existing records are retained. Check and repair any historical mismatches before validating constraints.
alter table public.ideas add unique (user_id, id);
alter table public.projects add unique (user_id, id);

alter table public.tasks add constraint tasks_workspace_tag
  foreign key (user_id, tag_id) references public.tags (user_id, id) on delete set null (tag_id) not valid;
alter table public.ideas
  add constraint ideas_workspace_tag foreign key (user_id, tag_id)
    references public.tags (user_id, id) on delete set null (tag_id) not valid,
  add constraint ideas_workspace_task foreign key (user_id, converted_task_id)
    references public.tasks (user_id, id) on delete set null (converted_task_id) not valid;
alter table public.routines add constraint routines_workspace_tag
  foreign key (user_id, tag_id) references public.tags (user_id, id) on delete set null (tag_id) not valid;
alter table public.projects
  add constraint projects_workspace_tag foreign key (user_id, tag_id)
    references public.tags (user_id, id) on delete set null (tag_id) not valid,
  add constraint projects_workspace_idea foreign key (user_id, idea_id)
    references public.ideas (user_id, id) on delete set null (idea_id) not valid;
alter table public.project_steps add constraint steps_workspace_project
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete cascade not valid;

-- Routine IDs on generated tasks are historical provenance. Preserve them when a template is deleted.
create function public.check_task_routine_workspace()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.routine_id is not distinct from old.routine_id and new.user_id = old.user_id then return new; end if;
  end if;
  if new.routine_id is not null and not exists (
    select 1 from public.routines where id = new.routine_id and user_id = new.user_id
  ) then
    raise exception 'Routine is unavailable' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger tasks_workspace_routine
before insert or update of user_id, routine_id on public.tasks
for each row execute function public.check_task_routine_workspace();

create function public.check_attachment_workspace_parent()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.parent_id = old.parent_id and new.parent_type = old.parent_type and new.user_id = old.user_id then return new; end if;
  end if;
  if (new.parent_type = 'task' and not exists (
      select 1 from public.tasks where id = new.parent_id and user_id = new.user_id
    )) or (new.parent_type = 'idea' and not exists (
      select 1 from public.ideas where id = new.parent_id and user_id = new.user_id
    )) then
    raise exception 'Attachment parent is unavailable' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger attachments_workspace_parent
before insert or update of user_id, parent_type, parent_id on public.attachments
for each row execute function public.check_attachment_workspace_parent();
