alter table public.tags add unique (user_id, id);

create table public.notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  note_date date not null,
  tag_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (nullif(trim(title), '') is not null or nullif(trim(body), '') is not null),
  foreign key (user_id, tag_id) references public.tags(user_id, id) on delete set null (tag_id)
);

create index notes_by_day on public.notes(user_id, note_date desc);
alter table public.notes enable row level security;
create policy "own notes" on public.notes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.notes to authenticated;
