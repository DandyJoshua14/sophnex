-- Payments are organisation-scoped (like invoices since the org-tagging work):
-- every payment recorded through the app now stamps org_id at insert time.
-- This migration (a) ensures the column exists and (b) backfills legacy
-- invoice-linked payments from their invoice's organisation, so historical
-- payments stop leaking across organisations in lists and aggregates.
-- General payments with no invoice stay untagged (visible via the legacy
-- null rule) until they are reviewed manually.

alter table public.payments
  add column if not exists org_id uuid references public.organisations(id) on delete set null;

create index if not exists idx_payments_org_id on public.payments(org_id);

update public.payments p
set org_id = i.org_id
from public.invoices i
where p.invoice_id = i.id
  and p.org_id is null
  and i.org_id is not null;
