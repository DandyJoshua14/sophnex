-- Project operations: project_staff, tasks, project_expenses, project_calls, activity_logs, project_financial_summary view.
-- Run in Supabase SQL Editor if your DB is not yet extended.

-- project_staff: assign staff to project with role and hourly rate
create table if not exists public.project_staff (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  role text,
  hourly_rate numeric(12, 2),
  created_at timestamptz default now(),
  unique(project_id, staff_id)
);
create index if not exists idx_project_staff_project_id on public.project_staff(project_id);

-- tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  status text default 'todo' check (status in ('todo', 'in_progress', 'review', 'done')),
  assigned_to uuid references public.staff(id) on delete set null,
  due_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_tasks_project_id on public.tasks(project_id);
create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_tasks_due_date on public.tasks(due_date);

-- project_expenses
create table if not exists public.project_expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  amount numeric(12, 2) not null,
  category text,
  description text,
  receipt_url text,
  created_at timestamptz default now()
);
create index if not exists idx_project_expenses_project_id on public.project_expenses(project_id);
create index if not exists idx_project_expenses_category on public.project_expenses(category);

-- project_calls (call_date + call_time, optional scheduled_by → staff)
create table if not exists public.project_calls (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  scheduled_by uuid references public.staff(id),
  call_date date not null,
  call_time time without time zone not null,
  duration_minutes integer default 60,
  agenda text,
  meeting_link text,
  client_phone text,
  status text default 'scheduled',
  created_at timestamptz default now()
);
create index if not exists idx_project_calls_project_id on public.project_calls(project_id);
create index if not exists idx_calls_date on public.project_calls(call_date);

-- activity_logs
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  action_type text not null,
  entity_type text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz default now()
);
create index if not exists idx_activity_logs_project_id on public.activity_logs(project_id);
create index if not exists idx_activity_logs_created_at on public.activity_logs(created_at desc);

-- Link invoices to projects (required for financial summary)
alter table public.invoices add column if not exists project_id uuid references public.projects(id);
create index if not exists idx_invoices_project_id on public.invoices(project_id) where project_id is not null;

-- project_financial_summary view
create or replace view public.project_financial_summary as
select
  p.id as project_id,
  coalesce((select sum(i.total_amount) from public.invoices i where i.project_id = p.id), 0)::numeric as total_invoiced,
  coalesce((select sum(pm.amount) from public.payments pm join public.invoices i on i.id = pm.invoice_id where i.project_id = p.id), 0)::numeric as total_received,
  coalesce((select sum(e.amount) from public.project_expenses e where e.project_id = p.id), 0)::numeric as total_expenses,
  (coalesce((select sum(pm.amount) from public.payments pm join public.invoices i on i.id = pm.invoice_id where i.project_id = p.id), 0)
   - coalesce((select sum(e.amount) from public.project_expenses e where e.project_id = p.id), 0))::numeric as net_profit,
  p.budget
from public.projects p;

-- Storage bucket for receipts (run in Supabase Dashboard > Storage or via API)
-- Create a bucket named "receipts" with public read if you want receipt URLs to be viewable.
-- RLS: allow authenticated uploads/select for your app.
