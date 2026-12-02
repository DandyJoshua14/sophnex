-- Repair: infinite recursion (42P17) on public.organisation_members.
--
-- Root cause: the membership policies queried public.organisation_members
-- from inside their own USING / WITH CHECK clauses (plus a self-join in the
-- profiles policy), so every read re-entered the same policies forever.
--
-- Fix: membership checks move into SECURITY DEFINER helpers (which bypass
-- RLS by design), and every policy calls the helpers instead of querying
-- the membership table directly. Run in Supabase SQL Editor or via
-- supabase db push. Safe to re-run: all statements are idempotent.
--
-- NOTE (live-DB lesson): some databases predate individual columns — an old
-- bare table makes a later CREATE TABLE IF NOT EXISTS a silent no-op, so the
-- column is missing even though "all migrations ran". The §0 guard block
-- below adds every policy-referenced column explicitly before any policy is
-- created, turning an obscure 42703 into a non-issue.

-- ─── 0. Schema guards: every column referenced by the policies below ─
-- Plain uuid, deliberately no FK: FK validation could fail on legacy rows,
-- and policies don't need constraints. Missing TABLES abort loudly — a
-- policy on a nonexistent table must fail visibly, never be skipped.
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('brandkit_projects', 'org_id'),
      ('marketing_connections', 'org_id'),
      ('invoices', 'org_id'),
      ('payments', 'org_id'),
      ('projects', 'org_id'),
      ('staff', 'org_id'),
      ('events', 'org_id'),
      ('event_registrations', 'org_id'),
      ('branches', 'org_id'),
      ('terminals', 'org_id'),
      ('sales', 'org_id'),
      ('cash_closures', 'org_id'),
      ('event_ticket_types', 'event_id'),
      ('event_custom_fields', 'event_id'),
      ('event_discount_codes', 'event_id'),
      ('event_checkins', 'registration_id'),
      ('project_staff', 'project_id'),
      ('tasks', 'project_id'),
      ('project_expenses', 'project_id'),
      ('project_calls', 'project_id'),
      ('activity_logs', 'project_id')
    ) as v(tbl, col)
  loop
    if to_regclass('public.' || rec.tbl) is null then
      raise exception 'Table public.% does not exist — create it before applying RLS policies', rec.tbl;
    end if;
    execute format('alter table public.%I add column if not exists %I uuid', rec.tbl, rec.col);
  end loop;
end $$;

-- ─── Helpers ─────────────────────────────────────────────────────
-- Fixed search_path + revoked PUBLIC execute keep these safe to call from
-- RLS policies. Granted to `authenticated` only.

create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organisation_members
    where org_id = p_org_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_org_manager(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organisation_members
    where org_id = p_org_id and user_id = auth.uid() and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_org_editor(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organisation_members
    where org_id = p_org_id and user_id = auth.uid() and role in ('owner', 'admin', 'member')
  );
$$;

create or replace function public.shares_org_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organisation_members m1
    join public.organisation_members m2 on m2.org_id = m1.org_id
    where m1.user_id = auth.uid() and m2.user_id = p_user_id
  );
$$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.is_org_manager(uuid) from public;
revoke all on function public.is_org_editor(uuid) from public;
revoke all on function public.shares_org_with(uuid) from public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_manager(uuid) to authenticated;
grant execute on function public.is_org_editor(uuid) to authenticated;
grant execute on function public.shares_org_with(uuid) to authenticated;

-- ─── organisation_members: drop self-referencing policies, recreate ──
drop policy if exists "members_select_own_org" on public.organisation_members;
create policy "members_select_own_org" on public.organisation_members for select
  to authenticated
  using (public.is_org_member(organisation_members.org_id));

drop policy if exists "members_manage_manager" on public.organisation_members;
create policy "members_manage_manager" on public.organisation_members for all
  to authenticated
  using (public.is_org_manager(organisation_members.org_id))
  with check (public.is_org_manager(organisation_members.org_id));

-- ─── Organisations ───────────────────────────────────────────────
drop policy if exists "organisations_select_member" on public.organisations;
create policy "organisations_select_member" on public.organisations for select
  to authenticated
  using (public.is_org_member(organisations.id));

drop policy if exists "organisations_update_manager" on public.organisations;
create policy "organisations_update_manager" on public.organisations for update
  to authenticated
  using (public.is_org_manager(organisations.id))
  with check (public.is_org_manager(organisations.id));

-- ─── Profiles (self-join removed) ────────────────────────────────
drop policy if exists "profiles_select_shared_org" on public.profiles;
create policy "profiles_select_shared_org" on public.profiles for select
  to authenticated
  using (
    profiles.user_id = (select auth.uid())
    or public.shares_org_with(profiles.user_id)
  );

-- ─── Brand Kit + Marketing ───────────────────────────────────────
drop policy if exists "brandkit_select_member" on public.brandkit_projects;
create policy "brandkit_select_member" on public.brandkit_projects for select
  to authenticated
  using (public.is_org_member(brandkit_projects.org_id));

drop policy if exists "brandkit_write_member" on public.brandkit_projects;
create policy "brandkit_write_member" on public.brandkit_projects for all
  to authenticated
  using (public.is_org_editor(brandkit_projects.org_id))
  with check (public.is_org_editor(brandkit_projects.org_id));

drop policy if exists "marketing_select_member" on public.marketing_connections;
create policy "marketing_select_member" on public.marketing_connections for select
  to authenticated
  using (public.is_org_member(marketing_connections.org_id));

drop policy if exists "marketing_write_member" on public.marketing_connections;
create policy "marketing_write_member" on public.marketing_connections for all
  to authenticated
  using (public.is_org_editor(marketing_connections.org_id))
  with check (public.is_org_editor(marketing_connections.org_id));

-- ─── Business tables: org members access own-org rows; legacy NULL org rows stay visible
drop policy if exists "invoices_org_access" on public.invoices;
create policy "invoices_org_access" on public.invoices for all
  to authenticated
  using (invoices.org_id is null or public.is_org_member(invoices.org_id))
  with check (invoices.org_id is null or public.is_org_member(invoices.org_id));

drop policy if exists "payments_org_access" on public.payments;
create policy "payments_org_access" on public.payments for all
  to authenticated
  using (payments.org_id is null or public.is_org_member(payments.org_id))
  with check (payments.org_id is null or public.is_org_member(payments.org_id));

drop policy if exists "projects_org_access" on public.projects;
create policy "projects_org_access" on public.projects for all
  to authenticated
  using (projects.org_id is null or public.is_org_member(projects.org_id))
  with check (projects.org_id is null or public.is_org_member(projects.org_id));

drop policy if exists "staff_org_access" on public.staff;
create policy "staff_org_access" on public.staff for all
  to authenticated
  using (staff.org_id is null or public.is_org_member(staff.org_id))
  with check (staff.org_id is null or public.is_org_member(staff.org_id));

drop policy if exists "events_org_access" on public.events;
create policy "events_org_access" on public.events for all
  to authenticated
  using (events.org_id is null or public.is_org_member(events.org_id))
  with check (events.org_id is null or public.is_org_member(events.org_id));

drop policy if exists "event_registrations_org_access" on public.event_registrations;
create policy "event_registrations_org_access" on public.event_registrations for all
  to authenticated
  using (event_registrations.org_id is null or public.is_org_member(event_registrations.org_id))
  with check (event_registrations.org_id is null or public.is_org_member(event_registrations.org_id));

-- ─── Child tables governed through parent event/project ──────────
drop policy if exists "ticket_types_via_event" on public.event_ticket_types;
create policy "ticket_types_via_event" on public.event_ticket_types for all
  to authenticated
  using (exists (select 1 from public.events e where e.id = event_ticket_types.event_id and (e.org_id is null or public.is_org_member(e.org_id))))
  with check (exists (select 1 from public.events e where e.id = event_ticket_types.event_id and (e.org_id is null or public.is_org_member(e.org_id))));

drop policy if exists "custom_fields_via_event" on public.event_custom_fields;
create policy "custom_fields_via_event" on public.event_custom_fields for all
  to authenticated
  using (exists (select 1 from public.events e where e.id = event_custom_fields.event_id and (e.org_id is null or public.is_org_member(e.org_id))))
  with check (exists (select 1 from public.events e where e.id = event_custom_fields.event_id and (e.org_id is null or public.is_org_member(e.org_id))));

drop policy if exists "discount_codes_via_event" on public.event_discount_codes;
create policy "discount_codes_via_event" on public.event_discount_codes for all
  to authenticated
  using (exists (select 1 from public.events e where e.id = event_discount_codes.event_id and (e.org_id is null or public.is_org_member(e.org_id))))
  with check (exists (select 1 from public.events e where e.id = event_discount_codes.event_id and (e.org_id is null or public.is_org_member(e.org_id))));

drop policy if exists "checkins_via_event" on public.event_checkins;
create policy "checkins_via_event" on public.event_checkins for all
  to authenticated
  using (exists (select 1 from public.event_registrations r join public.events e on e.id = r.event_id where r.id = event_checkins.registration_id and (e.org_id is null or public.is_org_member(e.org_id))))
  with check (exists (select 1 from public.event_registrations r join public.events e on e.id = r.event_id where r.id = event_checkins.registration_id and (e.org_id is null or public.is_org_member(e.org_id))));

drop policy if exists "project_staff_via_project" on public.project_staff;
create policy "project_staff_via_project" on public.project_staff for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = project_staff.project_id and (p.org_id is null or public.is_org_member(p.org_id))))
  with check (exists (select 1 from public.projects p where p.id = project_staff.project_id and (p.org_id is null or public.is_org_member(p.org_id))));

drop policy if exists "tasks_via_project" on public.tasks;
create policy "tasks_via_project" on public.tasks for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = tasks.project_id and (p.org_id is null or public.is_org_member(p.org_id))))
  with check (exists (select 1 from public.projects p where p.id = tasks.project_id and (p.org_id is null or public.is_org_member(p.org_id))));

drop policy if exists "expenses_via_project" on public.project_expenses;
create policy "expenses_via_project" on public.project_expenses for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = project_expenses.project_id and (p.org_id is null or public.is_org_member(p.org_id))))
  with check (exists (select 1 from public.projects p where p.id = project_expenses.project_id and (p.org_id is null or public.is_org_member(p.org_id))));

drop policy if exists "calls_via_project" on public.project_calls;
create policy "calls_via_project" on public.project_calls for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = project_calls.project_id and (p.org_id is null or public.is_org_member(p.org_id))))
  with check (exists (select 1 from public.projects p where p.id = project_calls.project_id and (p.org_id is null or public.is_org_member(p.org_id))));

drop policy if exists "activity_logs_via_project" on public.activity_logs;
create policy "activity_logs_via_project" on public.activity_logs for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = activity_logs.project_id and (p.org_id is null or public.is_org_member(p.org_id))))
  with check (exists (select 1 from public.projects p where p.id = activity_logs.project_id and (p.org_id is null or public.is_org_member(p.org_id))));

-- ─── Ops foundation tables ───────────────────────────────────────
drop policy if exists "branches_member_access" on public.branches;
create policy "branches_member_access" on public.branches for all
  to authenticated
  using (public.is_org_member(branches.org_id))
  with check (public.is_org_editor(branches.org_id));

drop policy if exists "terminals_member_access" on public.terminals;
create policy "terminals_member_access" on public.terminals for all
  to authenticated
  using (public.is_org_member(terminals.org_id))
  with check (public.is_org_editor(terminals.org_id));

drop policy if exists "sales_member_access" on public.sales;
create policy "sales_member_access" on public.sales for all
  to authenticated
  using (public.is_org_member(sales.org_id))
  with check (public.is_org_editor(sales.org_id));

drop policy if exists "closures_member_access" on public.cash_closures;
create policy "closures_member_access" on public.cash_closures for all
  to authenticated
  using (public.is_org_member(cash_closures.org_id))
  with check (public.is_org_editor(cash_closures.org_id));
