-- Allow general payments (no invoice): make invoice_id nullable
alter table public.payments alter column invoice_id drop not null;
