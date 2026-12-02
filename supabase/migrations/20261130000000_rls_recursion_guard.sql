-- Guard: make RLS recursion (42P17) structurally impossible.
--
-- Context: opening a Brand Kit generation surfaced
-- "infinite recursion detected in policy for relation organisation_members"
-- even with the 20261125000000 helper-based fix recorded as applied.
-- The fix's DROP POLICY statements are name-specific, so a self-referencing
-- policy coexisting under ANY OTHER NAME (re-run setup script, dashboard-UI
-- edit) silently reintroduces the recursion. This migration purges by
-- CONTENT (policy expression references its own table), not by name, then
-- re-applies the canonical helper-based set. Safe to re-run.
--
-- It also converts the two brandkit_versions policies from inline
-- organisation_members joins to the SECURITY DEFINER helpers, leaving the
-- helpers as the only code path that ever reads the membership table
-- from inside a policy.

-- ─── 0. Preconditions: helpers must exist ──────────────────────────
do $$
begin
  if not exists (select 1 from pg_proc where proname = 'is_org_member') then
    raise exception 'RLS helper is_org_member() is missing — apply 20261125000000_fix_org_rls_recursion.sql first';
  end if;
  if not exists (select 1 from pg_proc where proname = 'is_org_manager') then
    raise exception 'RLS helper is_org_manager() is missing — apply 20261125000000_fix_org_rls_recursion.sql first';
  end if;
  if not exists (select 1 from pg_proc where proname = 'is_org_editor') then
    raise exception 'RLS helper is_org_editor() is missing — apply 20261125000000_fix_org_rls_recursion.sql first';
  end if;
  if not exists (select 1 from pg_proc where proname = 'shares_org_with') then
    raise exception 'RLS helper shares_org_with() is missing — apply 20261125000000_fix_org_rls_recursion.sql first';
  end if;
end $$;

-- ─── 1. Dynamic purge: drop ANY policy whose expression re-enters ──
-- ─── its own table via FROM/JOIN (the exact shape that causes 42P17) ─
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and tablename in ('organisation_members', 'profiles', 'organisations')
      and (
        coalesce(qual, '') ~* 'from\s+(public\.)?organisation_members|join\s+(public\.)?organisation_members'
        or coalesce(with_check, '') ~* 'from\s+(public\.)?organisation_members|join\s+(public\.)?organisation_members'
        or coalesce(qual, '') ~* 'from\s+(public\.)?profiles|join\s+(public\.)?profiles'
        or coalesce(with_check, '') ~* 'from\s+(public\.)?profiles|join\s+(public\.)?profiles'
        or coalesce(qual, '') ~* 'from\s+(public\.)?organisations|join\s+(public\.)?organisations'
        or coalesce(with_check, '') ~* 'from\s+(public\.)?organisations|join\s+(public\.)?organisations'
      )
  loop
    -- Canonical policies only call helper functions (is_org_member(...),
    -- shares_org_with(...)) and never FROM/JOIN a table in their expression,
    -- so they can never match this filter.
    raise notice 'Dropping self-referencing policy %.% (%)', r.schemaname, r.tablename, r.policyname;
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- ─── 2. Canonical helper-based set (same as the fix migration) ──────
drop policy if exists "members_select_own_org" on public.organisation_members;
create policy "members_select_own_org" on public.organisation_members for select
  to authenticated
  using (public.is_org_member(organisation_members.org_id));

drop policy if exists "members_manage_manager" on public.organisation_members;
create policy "members_manage_manager" on public.organisation_members for all
  to authenticated
  using (public.is_org_manager(organisation_members.org_id))
  with check (public.is_org_manager(organisation_members.org_id));

drop policy if exists "organisations_select_member" on public.organisations;
create policy "organisations_select_member" on public.organisations for select
  to authenticated
  using (public.is_org_member(organisations.id));

drop policy if exists "organisations_update_manager" on public.organisations;
create policy "organisations_update_manager" on public.organisations for update
  to authenticated
  using (public.is_org_manager(organisations.id))
  with check (public.is_org_manager(organisations.id));

drop policy if exists "profiles_select_shared_org" on public.profiles;
create policy "profiles_select_shared_org" on public.profiles for select
  to authenticated
  using (
    profiles.user_id = (select auth.uid())
    or public.shares_org_with(profiles.user_id)
  );

-- ─── 3. brandkit_versions via helpers (was: inline joins) ───────────
drop policy if exists "brandkit_versions_select_member" on public.brandkit_versions;
create policy "brandkit_versions_select_member" on public.brandkit_versions for select
  to authenticated
  using (exists (
    select 1 from public.brandkit_projects p
    where p.id = brandkit_versions.project_id and public.is_org_member(p.org_id)
  ));

drop policy if exists "brandkit_versions_write_member" on public.brandkit_versions;
create policy "brandkit_versions_write_member" on public.brandkit_versions for all
  to authenticated
  using (exists (
    select 1 from public.brandkit_projects p
    where p.id = brandkit_versions.project_id and public.is_org_editor(p.org_id)
  ))
  with check (exists (
    select 1 from public.brandkit_projects p
    where p.id = brandkit_versions.project_id and public.is_org_editor(p.org_id)
  ));
