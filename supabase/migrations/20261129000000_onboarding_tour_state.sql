-- First-visit onboarding tours: per-user, per-page seen state.
-- Maps route pattern -> 'done' | 'skipped'. JSONB so new pages and tour
-- revisions never need schema changes. Rides the existing profiles RLS
-- (users update/select own row); no policy change required.

alter table public.profiles
  add column if not exists tour_state jsonb not null default '{}';
