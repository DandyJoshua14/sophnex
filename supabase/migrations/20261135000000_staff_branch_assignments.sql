-- Many-to-many staff <-> branch assignments.
--
-- staff.branch_id (single "primary" shop, added earlier) stays as the
-- primary assignment; this junction holds the full set, so a staff member
-- can belong to several shops. Backfilled from the existing column.
-- RLS enabled with no policies (deny by default): only the service-role
-- admin client reads/writes assignments (visibility helpers, staff forms).

create table if not exists public.staff_branches (
  staff_id uuid not null references public.staff(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (staff_id, branch_id)
);
create index if not exists idx_staff_branches_branch_id on public.staff_branches(branch_id);
alter table public.staff_branches enable row level security;

insert into public.staff_branches (staff_id, branch_id)
select id, branch_id from public.staff
where branch_id is not null
on conflict (staff_id, branch_id) do nothing;
