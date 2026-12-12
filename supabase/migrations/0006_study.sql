create table public.study_subjects (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (nullif(trim(name), '') is not null),
  tag_id uuid,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, tag_id) references public.tags(user_id, id) on delete set null (tag_id)
);

alter table public.study_subjects enable row level security;
create policy "own study subjects" on public.study_subjects for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.study_subjects to authenticated;

alter table public.tasks add column study_subject_id uuid,
  add foreign key (user_id, study_subject_id) references public.study_subjects(user_id, id) on delete set null (study_subject_id);

alter table public.attachments drop constraint attachments_parent_type_check,
  add check (parent_type in ('task', 'idea', 'study')),
  add column subject_id uuid,
  add column pinned_at timestamptz,
  add check (parent_type = 'study' or (subject_id is null and pinned_at is null)),
  add unique (user_id, id),
  add foreign key (user_id, subject_id) references public.study_subjects(user_id, id) on delete set null (subject_id);

create index attachments_by_subject on public.attachments(user_id, subject_id) where parent_type = 'study';
alter table public.notes add column study_file_id uuid,
  add foreign key (user_id, study_file_id) references public.attachments(user_id, id) on delete set null (study_file_id);
