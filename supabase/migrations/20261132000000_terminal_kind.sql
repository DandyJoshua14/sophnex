-- Terminal kind: physical POS device vs virtual (no-hardware) terminal.
-- Owners choose the kind when registering/assigning; payment flows show it.

alter table public.terminals
  add column if not exists kind text not null default 'physical'
  check (kind in ('physical', 'virtual'));
