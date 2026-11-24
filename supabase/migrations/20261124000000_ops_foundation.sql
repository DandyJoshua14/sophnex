-- Business operations foundation: branches, POS terminals, sales, cash closures.
-- Run in Supabase SQL Editor or via supabase db push.
-- All tables are org-scoped (org_id NOT NULL) with RLS mirroring the
-- brandkit/marketing pattern: org members read, owner/admin/member write.

-- ─── Branches (shops) ────────────────────────────────────────────
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  name text not null,
  district text,
  status text not null default 'online' check (status in ('online', 'busy', 'offline')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists branches_org_idx on public.branches(org_id);
create index if not exists branches_status_idx on public.branches(status);

-- ─── POS terminals ───────────────────────────────────────────────
create table if not exists public.terminals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  label text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists terminals_org_idx on public.terminals(org_id);
create index if not exists terminals_branch_idx on public.terminals(branch_id);

-- ─── Sales ───────────────────────────────────────────────────────
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  cashier_name text,
  total numeric(12,2) not null check (total >= 0),
  payment_method text not null default 'cash' check (payment_method in ('cash', 'card', 'transfer')),
  status text not null default 'completed' check (status in ('completed', 'pending', 'refunded')),
  sold_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists sales_org_idx on public.sales(org_id);
create index if not exists sales_branch_idx on public.sales(branch_id);
create index if not exists sales_sold_at_idx on public.sales(sold_at desc);
create index if not exists sales_method_idx on public.sales(payment_method);

-- ─── Cash closures (daily cash reconciliation per branch) ────────
create table if not exists public.cash_closures (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  business_date date not null,
  expected_cash numeric(12,2) not null default 0,
  counted_cash numeric(12,2) not null,
  note text,
  closed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(org_id, branch_id, business_date)
);
create index if not exists cash_closures_org_idx on public.cash_closures(org_id);
create index if not exists cash_closures_branch_date_idx on public.cash_closures(branch_id, business_date desc);

-- ─── RLS ─────────────────────────────────────────────────────────
alter table public.branches enable row level security;
alter table public.terminals enable row level security;
alter table public.sales enable row level security;
alter table public.cash_closures enable row level security;

drop policy if exists "branches_member_access" on public.branches;
create policy "branches_member_access" on public.branches for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = branches.org_id and m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.organisation_members m where m.org_id = branches.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')));

drop policy if exists "terminals_member_access" on public.terminals;
create policy "terminals_member_access" on public.terminals for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = terminals.org_id and m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.organisation_members m where m.org_id = terminals.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')));

drop policy if exists "sales_member_access" on public.sales;
create policy "sales_member_access" on public.sales for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = sales.org_id and m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.organisation_members m where m.org_id = sales.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')));

drop policy if exists "closures_member_access" on public.cash_closures;
create policy "closures_member_access" on public.cash_closures for all
  to authenticated
  using (exists (select 1 from public.organisation_members m where m.org_id = cash_closures.org_id and m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.organisation_members m where m.org_id = cash_closures.org_id and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'member')));
