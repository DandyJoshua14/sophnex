-- Free daily token pool for AI website generation (per organisation).
-- One row per org per day; the app checks it before streaming and increments
-- it after each successful generation. RLS is enabled with NO policies
-- (deny by default) — only the service-role admin client ever touches it.
-- Future paid plans reuse this table as the metering ledger.

create table if not exists public.brandkit_daily_usage (
  org_id uuid not null references public.organisations(id) on delete cascade,
  day date not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  generations integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (org_id, day)
);
create index if not exists brandkit_daily_usage_day_idx on public.brandkit_daily_usage(day);
alter table public.brandkit_daily_usage enable row level security;
