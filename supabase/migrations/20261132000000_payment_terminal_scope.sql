-- Per-shop terminal scoping for payments.
--
-- payments.terminal_id records which POS terminal processed a payment
-- (terminal -> branch gives shop attribution for free in reports).
-- staff.branch_id assigns a staff member to a shop; non-manager users only
-- ever see terminals of their own shop. Owners/admins see everything.

alter table public.payments
  add column if not exists terminal_id uuid references public.terminals(id) on delete set null;

alter table public.staff
  add column if not exists branch_id uuid references public.branches(id) on delete set null;

create index if not exists idx_payments_terminal_id on public.payments(terminal_id);
create index if not exists idx_staff_branch_id on public.staff(branch_id);
