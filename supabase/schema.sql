-- Sophnex Dashboard: tables for payments, projects, staff.
-- Run in Supabase SQL Editor. Table "invoices" already exists.

-- Payments (run when invoice is marked paid or manual entry)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id text not null references public.invoices(id) on delete cascade,
  amount numeric(12, 2) not null,
  payment_method text,
  payment_date timestamptz default now(),
  notes text,
  created_at timestamptz default now()
);
create index if not exists idx_payments_invoice_id on public.payments(invoice_id);
create index if not exists idx_payments_payment_date on public.payments(payment_date desc);
create index if not exists idx_payments_payment_method on public.payments(payment_method);

-- Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text,
  client_name text,
  description text,
  status text default 'planning' check (status in ('planning', 'ongoing', 'completed', 'on-hold')),
  budget numeric(12, 2),
  amount_spent numeric(12, 2) default 0,
  start_date date,
  due_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_projects_status on public.projects(status);
create index if not exists idx_projects_created_at on public.projects(created_at desc);

-- Optional: add project_id to invoices to link invoices to projects
-- alter table public.invoices add column if not exists project_id uuid references public.projects(id);

-- Staff
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  role text,
  email text,
  phone text,
  salary numeric(12, 2),
  employment_type text check (employment_type in ('full-time', 'part-time', 'contract')),
  status text default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz default now()
);
create index if not exists idx_staff_status on public.staff(status);
create index if not exists idx_staff_role on public.staff(role);

-- RLS policies (adjust as needed; enable RLS on each table if required)
-- alter table public.payments enable row level security;
-- create policy "payments_select" on public.payments for select using (true);
-- create policy "payments_insert" on public.payments for insert with check (true);
-- (similar for projects, staff)
