-- Second Brain: role grants. Newer Supabase projects no longer auto-grant
-- table privileges, so RLS policies alone aren't enough — the authenticated
-- role needs explicit table access (RLS then scopes rows per user).
-- The anon role deliberately gets nothing: the app only queries after sign-in.

grant usage on schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;

-- future tables created in this schema get the same access automatically
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
