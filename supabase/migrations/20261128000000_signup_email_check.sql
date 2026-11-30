-- Pre-signup duplicate check: lets the public signup form ask
-- "is this email already registered?" with a single indexed lookup instead
-- of paginating auth users or relying on signUp error text (which varies
-- with the project's email-enumeration protection setting).
--
-- Security notes (accepted trade-off, matches existing UX):
-- * The signup form already tells users when an email is taken
--   ("An account with this email already exists"), so this function
--   discloses nothing new — it just moves the check before creation.
-- * SECURITY DEFINER with a fixed search_path; EXECUTE granted only to
--   anon + authenticated (revoked from PUBLIC).
-- * Returns a boolean only — never user rows, hashes, or metadata.

create or replace function public.auth_email_exists(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from auth.users
    where email = lower(nullif(trim(p_email), ''))
  );
$$;

revoke all on function public.auth_email_exists(text) from public;
grant execute on function public.auth_email_exists(text) to anon, authenticated;
