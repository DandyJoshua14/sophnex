-- Organisation banking details + Paystack virtual-terminal account numbers.
--
-- organisations.bank_*       : owner-set payout account (shown on invoices
--                              when no virtual terminal is assigned).
-- terminals.paystack_virtual_*: the dedicated NUBAN Paystack issues when a
--                              virtual terminal is created via API.
-- invoices.virtual_terminal_id: optional assignment; when set (and the
--                              terminal has a DAN), its account number is
--                              shown on the invoice instead of the org bank.

alter table public.organisations
  add column if not exists bank_code text;

alter table public.organisations
  add column if not exists bank_name text;

alter table public.organisations
  add column if not exists bank_account_number text;

alter table public.organisations
  add column if not exists bank_account_name text;

alter table public.terminals
  add column if not exists paystack_virtual_code text;

alter table public.terminals
  add column if not exists virtual_account_number text;

alter table public.terminals
  add column if not exists virtual_account_name text;

alter table public.terminals
  add column if not exists virtual_bank text;

alter table public.invoices
  add column if not exists virtual_terminal_id uuid references public.terminals(id) on delete set null;

create index if not exists idx_invoices_virtual_terminal_id on public.invoices(virtual_terminal_id);
