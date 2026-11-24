-- SaaS multi-organisation foundation.
-- Run in Supabase SQL Editor or via supabase db push.
-- Imperative workflow: this file is the source of truth for org tables.

-- ─── Organisations ─────────────────────────────────────────────
create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  logo_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organisations_slug_idx on public.organisations(slug);
create index if not exists organisations_created_by_idx on public.organisations(created_by);

-- ─── Memberships (fixed roles: owner/admin/member/viewer) ───────
create table if not exists public.organisation_members (
  org_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists organisation_members_user_idx on public.organisation_members(user_id);
create index if not exists organisation_members_org_idx on public.organisation_members(org_id);

-- ─── Profiles ──────────────────────────────────────────────────
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ─── Brand Kit projects (UI shell v1) ──────────────────────────
create table if not exists public.brandkit_projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  name text not null,
  brief jsonb,
  website_json jsonb,
  status text not null default 'draft' check (status in ('draft', 'generated')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists brandkit_projects_org_idx on public.brandkit_projects(org_id);

-- ─── Marketing provider connections (UI shell v1) ──────────────
create table if not exists public.marketing_connections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  provider text not null check (provider in ('mailchimp', 'brevo', 'make', 'resend')),
  status text not null default 'disconnected' check (status in ('connected', 'disconnected')),
  settings jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(org_id, provider)
);
create index if not exists marketing_connections_org_idx on public.marketing_connections(org_id);

-- ─── Org logos bucket ──────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('org-logos', 'org-logos', true)
on conflict (id) do nothing;

-- ─── org_id on business tables (nullable for legacy backfill) ──
alter table public.invoices add column if not exists org_id uuid references public.organisations(id) on delete set null;
alter table public.payments add column if not exists org_id uuid references public.organisations(id) on delete set null;
alter table public.projects add column if not exists org_id uuid references public.organisations(id) on delete set null;
alter table public.staff add column if not exists org_id uuid references public.organisations(id) on delete set null;
alter table public.events add column if not exists org_id uuid references public.organisations(id) on delete set null;
alter table public.event_registrations add column if not exists org_id uuid references public.organisations(id) on delete set null;

create index if not exists invoices_org_idx on public.invoices(org_id);
create index if not exists payments_org_idx on public.payments(org_id);
create index if not exists projects_org_idx on public.projects(org_id);
create index if not exists staff_org_idx on public.staff(org_id);
create index if not exists events_org_idx on public.events(org_id);
create index if not exists event_registrations_org_idx on public.event_registrations(org_id);

-- ─── Backfill note ─────────────────────────────────────────────
-- Existing rows keep org_id NULL and stay visible to all org members
-- until assigned. To claim them, run e.g.:
--   insert into public.organisations (name, slug) values ('Default Organisation', 'default') returning id;
--   update public.events set org_id = '<org-id>' where org_id is null;
--   update public.invoices set org_id = '<org-id>' where org_id is null;
--   update public.payments set org_id = '<org-id>' where org_id is null;
--   update public.projects set org_id = '<org-id>' where org_id is null;
--   update public.staff set org_id = '<org-id>' where org_id is null;
--   update public.event_registrations set org_id = '<org-id>' where org_id is null;

-- ─── RLS ───────────────────────────────────────────────────────
alter table public.organisations enable row level security;
alter table public.organisation_members enable row level security;
alter table public.profiles enable row level security;
alter table public.brandkit_projects enable row level security;
alter table public.marketing_connections enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.projects enable row level security;
alter table public.staff enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;

-- Organisations: members can read their orgs; owners/admins can update; any authed user can create (signup flow uses service role anyway)
drop policy if exists "organisations_select_member" on public.organisations;
create policy "organisations_select_member" on public.organisations for select
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = organisations.id and m.user_id = (select auth.uid())));
drop policy if exists "organisations_insert_any" on public.organisations;
create policy "organisations_insert_any" on public.organisations for insert
  to authenticated
  with check (true);
drop policy if exists "organisations_update_manager" on public.organisations;
create policy "organisations_update_manager" on public.organisations for update
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = organisations.id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin')))
  with check (exists (select 1 from public.organisation_members m where m.org_id = organisations.id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin')));

-- Memberships: members read own org roster; owners/admins manage
drop policy if exists "members_select_own_org" on public.organisation_members;
create policy "members_select_own_org" on public.organisation_members for select
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = organisation_members.org_id and m.user_id = (select auth.uid())));
drop policy if exists "members_manage_manager" on public.organisation_members;
create policy "members_manage_manager" on public.organisation_members for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = organisation_members.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin')))
  with check (exists (select 1 from public.organisation_members m where m.org_id = organisation_members.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin')));

-- Profiles: users read all member profiles in shared orgs; users update own
drop policy if exists "profiles_select_shared_org" on public.profiles;
create policy "profiles_select_shared_org" on public.profiles for select
  to authenticated
  using (
    profiles.user_id = (select auth.uid())
    or exists (
      select 1 from public.organisation_members m1
      join public.organisation_members m2 on m2.org_id = m1.org_id
      where m1.user_id = (select auth.uid()) and m2.user_id = profiles.user_id
    )
  );
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update
  to authenticated
  using (profiles.user_id = (select auth.uid()))
  with check (profiles.user_id = (select auth.uid()));
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert
  to authenticated
  with check (profiles.user_id = (select auth.uid()));

-- Brand Kit + Marketing: org members read; member+ write
drop policy if exists "brandkit_select_member" on public.brandkit_projects;
create policy "brandkit_select_member" on public.brandkit_projects for select
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = brandkit_projects.org_id and m.user_id = (select auth.uid())));
drop policy if exists "brandkit_write_member" on public.brandkit_projects;
create policy "brandkit_write_member" on public.brandkit_projects for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = brandkit_projects.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')))
  with check (exists (select 1 from public.organisation_members m where m.org_id = brandkit_projects.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')));

drop policy if exists "marketing_select_member" on public.marketing_connections;
create policy "marketing_select_member" on public.marketing_connections for select
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = marketing_connections.org_id and m.user_id = (select auth.uid())));
drop policy if exists "marketing_write_member" on public.marketing_connections;
create policy "marketing_write_member" on public.marketing_connections for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = marketing_connections.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')))
  with check (exists (select 1 from public.organisation_members m where m.org_id = marketing_connections.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')));

-- Business tables: org members access own-org rows; legacy NULL org rows stay visible
drop policy if exists "invoices_org_access" on public.invoices;
create policy "invoices_org_access" on public.invoices for all
  to authenticated
  using (invoices.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = invoices.org_id and m.user_id = (select auth.uid())))
  with check (invoices.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = invoices.org_id and m.user_id = (select auth.uid())));
drop policy if exists "payments_org_access" on public.payments;
create policy "payments_org_access" on public.payments for all
  to authenticated
  using (payments.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = payments.org_id and m.user_id = (select auth.uid())))
  with check (payments.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = payments.org_id and m.user_id = (select auth.uid())));
drop policy if exists "projects_org_access" on public.projects;
create policy "projects_org_access" on public.projects for all
  to authenticated
  using (projects.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = projects.org_id and m.user_id = (select auth.uid())))
  with check (projects.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = projects.org_id and m.user_id = (select auth.uid())));
drop policy if exists "staff_org_access" on public.staff;
create policy "staff_org_access" on public.staff for all
  to authenticated
  using (staff.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = staff.org_id and m.user_id = (select auth.uid())))
  with check (staff.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = staff.org_id and m.user_id = (select auth.uid())));
drop policy if exists "events_org_access" on public.events;
create policy "events_org_access" on public.events for all
  to authenticated
  using (events.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = events.org_id and m.user_id = (select auth.uid())))
  with check (events.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = events.org_id and m.user_id = (select auth.uid())));
drop policy if exists "event_registrations_org_access" on public.event_registrations;
create policy "event_registrations_org_access" on public.event_registrations for all
  to authenticated
  using (event_registrations.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = event_registrations.org_id and m.user_id = (select auth.uid())))
  with check (event_registrations.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = event_registrations.org_id and m.user_id = (select auth.uid())));

-- Child tables governed through parent event/project
alter table public.event_ticket_types enable row level security;
alter table public.event_custom_fields enable row level security;
alter table public.event_discount_codes enable row level security;
alter table public.event_checkins enable row level security;
alter table public.project_staff enable row level security;
alter table public.tasks enable row level security;
alter table public.project_expenses enable row level security;
alter table public.project_calls enable row level security;

drop policy if exists "ticket_types_via_event" on public.event_ticket_types;
create policy "ticket_types_via_event" on public.event_ticket_types for all
  to authenticated
  using (exists (select 1 from public.events e where e.id = event_ticket_types.event_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.events e where e.id = event_ticket_types.event_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))));
drop policy if exists "custom_fields_via_event" on public.event_custom_fields;
create policy "custom_fields_via_event" on public.event_custom_fields for all
  to authenticated
  using (exists (select 1 from public.events e where e.id = event_custom_fields.event_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.events e where e.id = event_custom_fields.event_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))));
drop policy if exists "discount_codes_via_event" on public.event_discount_codes;
create policy "discount_codes_via_event" on public.event_discount_codes for all
  to authenticated
  using (exists (select 1 from public.events e where e.id = event_discount_codes.event_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.events e where e.id = event_discount_codes.event_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))));
drop policy if exists "checkins_via_event" on public.event_checkins;
create policy "checkins_via_event" on public.event_checkins for all
  to authenticated
  using (exists (select 1 from public.event_registrations r join public.events e on e.id = r.event_id where r.id = event_checkins.registration_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.event_registrations r join public.events e on e.id = r.event_id where r.id = event_checkins.registration_id and (e.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = e.org_id and m.user_id = (select auth.uid())))));

drop policy if exists "project_staff_via_project" on public.project_staff;
create policy "project_staff_via_project" on public.project_staff for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = project_staff.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.projects p where p.id = project_staff.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))));
drop policy if exists "tasks_via_project" on public.tasks;
create policy "tasks_via_project" on public.tasks for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = tasks.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.projects p where p.id = tasks.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))));
drop policy if exists "expenses_via_project" on public.project_expenses;
create policy "expenses_via_project" on public.project_expenses for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = project_expenses.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.projects p where p.id = project_expenses.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))));
drop policy if exists "calls_via_project" on public.project_calls;
create policy "calls_via_project" on public.project_calls for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = project_calls.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.projects p where p.id = project_calls.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))));

-- Storage: org logos (public read, authenticated manage)
drop policy if exists "org-logos public read" on storage.objects;
create policy "org-logos public read" on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'org-logos');
drop policy if exists "org-logos auth write" on storage.objects;
create policy "org-logos auth write" on storage.objects for insert
  to authenticated
  with check (bucket_id = 'org-logos');
drop policy if exists "org-logos auth update" on storage.objects;
create policy "org-logos auth update" on storage.objects for update
  to authenticated
  using (bucket_id = 'org-logos')
  with check (bucket_id = 'org-logos');
drop policy if exists "org-logos auth delete" on storage.objects;
create policy "org-logos auth delete" on storage.objects for delete
  to authenticated
  using (bucket_id = 'org-logos');

-- Activity logs governed through parent project
alter table public.activity_logs enable row level security;
drop policy if exists "activity_logs_via_project" on public.activity_logs;
create policy "activity_logs_via_project" on public.activity_logs for all
  to authenticated
  using (exists (select 1 from public.projects p where p.id = activity_logs.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))))
  with check (exists (select 1 from public.projects p where p.id = activity_logs.project_id and (p.org_id is null or exists (select 1 from public.organisation_members m where m.org_id = p.org_id and m.user_id = (select auth.uid())))));
