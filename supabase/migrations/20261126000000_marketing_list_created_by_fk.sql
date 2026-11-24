-- Link shared leads to organisations: FK from public.marketing_list.created_by
-- to public.organisations(id). This makes the AGENTS.md §3 "Organisation
-- tagging" contract structural instead of trust-only: the database itself
-- rejects any lead tagged with a non-existent organisation.
--
-- PRECONDITIONS — run these read-only checks in the SQL editor FIRST:
--
--   1. created_by must exist and be uuid:
--      select column_name, data_type, is_nullable from information_schema.columns
--       where table_schema = 'public' and table_name = 'marketing_list'
--         and column_name = 'created_by';
--      Expected: one row, data_type = 'uuid'. If the column is missing, the
--      migration below adds it. If it exists but is NOT uuid (e.g. text),
--      STOP — convert it first with an explicit backfill, e.g.:
--        alter table public.marketing_list alter column created_by type uuid
--          using nullif(trim(created_by), '')::uuid;
--      (fails loudly on non-UUID junk, which is what you want to see first).
--
--   2. No orphan tags (non-null values with no matching organisation):
--      select distinct created_by from public.marketing_list
--       where created_by is not null
--         and created_by not in (select id from public.organisations);
--      Must return zero rows. Either point those leads at a real org id or
--      set them to null before applying. The VALIDATE step below enforces
--      this and aborts the migration (rolling back) if orphans remain.
--
-- Semantics chosen:
-- - ON UPDATE CASCADE: if an org id ever changes, its leads follow it.
-- - ON DELETE NO ACTION (default restrictive): an organisation with leads
--   cannot be deleted by accident. If you prefer deletable orgs with
--   orphaned leads instead, swap NO ACTION for SET NULL.
-- - The existing marketing_list_created_by_idx index (AGENTS.md §3/§8) is
--   ensured below with IF NOT EXISTS for the dashboard's per-org grouping.

-- 1. Column must exist as uuid (no-op if the setup scripts already created it).
alter table public.marketing_list
  add column if not exists created_by uuid;

-- 2. Index backing the per-org grouping (no-op if already present).
create index if not exists marketing_list_created_by_idx
  on public.marketing_list (created_by);

-- 3. The relationship itself, added NOT VALID so creation never scans or
--    fails on existing rows; VALIDATE then checks the whole table at once.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'marketing_list_created_by_fkey'
      and connamespace = 'public'::regnamespace
  ) then
    alter table public.marketing_list
      add constraint marketing_list_created_by_fkey
      foreign key (created_by) references public.organisations (id)
      on update cascade
      on delete no action
      not valid;
  end if;
end $$;

alter table public.marketing_list
  validate constraint marketing_list_created_by_fkey;
