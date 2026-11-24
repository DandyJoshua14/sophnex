-- Brand Kit website publishing: versioned site files + publish state.
-- Run in Supabase SQL Editor or via supabase db push.

-- ─── Site versions (immutable snapshots of each generation) ──────
create table if not exists public.brandkit_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.brandkit_projects(id) on delete cascade,
  version_no integer not null,
  file_path text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(project_id, version_no)
);
create index if not exists brandkit_versions_project_idx on public.brandkit_versions(project_id);

-- ─── Publish state on projects ───────────────────────────────────
alter table public.brandkit_projects
  add column if not exists slug text unique;
alter table public.brandkit_projects
  add column if not exists published_version integer;
alter table public.brandkit_projects
  add column if not exists published_at timestamptz;
alter table public.brandkit_projects
  add column if not exists is_published boolean not null default false;
create index if not exists brandkit_projects_slug_idx on public.brandkit_projects(slug);

-- ─── Private storage bucket for generated site files ─────────────
-- Private on purpose: all reads/writes go through the server-side admin
-- client (published pages are served by the app's own /sites/[slug] route,
-- downloads are generated client-side). No public storage policies.
insert into storage.buckets (id, name, public)
values ('brandkit-sites', 'brandkit-sites', false)
on conflict (id) do nothing;

-- ─── RLS ─────────────────────────────────────────────────────────
alter table public.brandkit_versions enable row level security;

drop policy if exists "brandkit_versions_select_member" on public.brandkit_versions;
create policy "brandkit_versions_select_member" on public.brandkit_versions for select
  to authenticated
  using (exists (
    select 1 from public.brandkit_projects p
    join public.organisation_members m on m.org_id = p.org_id
    where p.id = brandkit_versions.project_id and m.user_id = (select auth.uid())
  ));

drop policy if exists "brandkit_versions_write_member" on public.brandkit_versions;
create policy "brandkit_versions_write_member" on public.brandkit_versions for all
  to authenticated
  using (exists (
    select 1 from public.brandkit_projects p
    join public.organisation_members m on m.org_id = p.org_id
    where p.id = brandkit_versions.project_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')
  ))
  with check (exists (
    select 1 from public.brandkit_projects p
    join public.organisation_members m on m.org_id = p.org_id
    where p.id = brandkit_versions.project_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')
  ));
