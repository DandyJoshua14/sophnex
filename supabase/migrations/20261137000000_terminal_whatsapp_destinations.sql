-- Tracks which WhatsApp numbers we have assigned as destinations on each
-- Paystack virtual terminal, so assignments can be reconciled exactly:
-- assigning a terminal to a shop adds that shop's staff WhatsApp numbers,
-- unassigning (or staff/shop changes) removes them again via the API.
-- RLS enabled with no policies (deny by default): admin client only.

create table if not exists public.terminal_whatsapp_destinations (
  terminal_id uuid not null references public.terminals(id) on delete cascade,
  whatsapp_number text not null,
  staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (terminal_id, whatsapp_number)
);
alter table public.terminal_whatsapp_destinations enable row level security;
