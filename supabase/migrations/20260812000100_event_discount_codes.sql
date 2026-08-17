-- Discount codes for events (single-code application, non-stackable)

create table if not exists event_discount_codes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  code text not null,
  description text,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  max_uses integer check (max_uses > 0),
  per_email_limit integer check (per_email_limit > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  applicable_ticket_type_ids uuid[],
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_discount_codes_window_check check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create unique index if not exists event_discount_codes_event_code_uq on event_discount_codes(event_id, upper(code));
create index if not exists event_discount_codes_event_idx on event_discount_codes(event_id);
create index if not exists event_discount_codes_active_idx on event_discount_codes(active) where active = true;

create table if not exists event_discount_code_usages (
  id uuid primary key default gen_random_uuid(),
  discount_code_id uuid not null references event_discount_codes(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  ticket_type_id uuid not null references event_ticket_types(id) on delete restrict,
  email text not null,
  payment_reference text not null,
  registration_id uuid references event_registrations(id) on delete set null,
  status text not null default 'reserved' check (status in ('reserved', 'applied', 'released')),
  discount_amount numeric(12,2) not null default 0,
  final_amount numeric(12,2) not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_discount_code_usages_discount_amount_non_negative check (discount_amount >= 0),
  constraint event_discount_code_usages_final_amount_non_negative check (final_amount >= 0)
);

create unique index if not exists event_discount_code_usages_payment_ref_uq on event_discount_code_usages(payment_reference);
create unique index if not exists event_discount_code_usages_registration_uq on event_discount_code_usages(registration_id) where registration_id is not null;
create index if not exists event_discount_code_usages_code_status_idx on event_discount_code_usages(discount_code_id, status);
create index if not exists event_discount_code_usages_email_idx on event_discount_code_usages(discount_code_id, email);

alter table event_registrations
  add column if not exists base_price numeric(12,2),
  add column if not exists discount_code_id uuid references event_discount_codes(id) on delete set null,
  add column if not exists discount_code text,
  add column if not exists discount_type text check (discount_type in ('percentage', 'fixed')),
  add column if not exists discount_value numeric(12,2),
  add column if not exists discount_amount numeric(12,2) default 0,
  add column if not exists final_amount numeric(12,2);

alter table event_pending_registrations
  add column if not exists base_price numeric(12,2),
  add column if not exists discount_code_id uuid references event_discount_codes(id) on delete set null,
  add column if not exists discount_code text,
  add column if not exists discount_type text check (discount_type in ('percentage', 'fixed')),
  add column if not exists discount_value numeric(12,2),
  add column if not exists discount_amount numeric(12,2) default 0,
  add column if not exists final_amount numeric(12,2);

update event_registrations r
set
  base_price = coalesce(r.base_price, tt.price),
  discount_amount = coalesce(r.discount_amount, 0),
  final_amount = coalesce(r.final_amount, r.payment_amount, tt.price)
from event_ticket_types tt
where r.ticket_type_id = tt.id;

create or replace function reserve_event_discount_code(
  p_event_id uuid,
  p_ticket_type_id uuid,
  p_email text,
  p_discount_code text,
  p_original_amount numeric,
  p_payment_reference text
)
returns table (
  ok boolean,
  error text,
  discount_code_id uuid,
  discount_code text,
  discount_type text,
  discount_value numeric,
  discount_amount numeric,
  final_amount numeric
)
language plpgsql
security definer
as $$
declare
  v_now timestamptz := now();
  v_code event_discount_codes%rowtype;
  v_normalized_code text;
  v_total_uses integer := 0;
  v_email_uses integer := 0;
  v_discount_amount numeric(12,2) := 0;
  v_final_amount numeric(12,2) := 0;
begin
  if p_discount_code is null or btrim(p_discount_code) = '' then
    return query
    select true, null::text, null::uuid, null::text, null::text, null::numeric, 0::numeric, greatest(coalesce(p_original_amount, 0), 0)::numeric;
    return;
  end if;

  if p_payment_reference is null or btrim(p_payment_reference) = '' then
    return query
    select false, 'Missing payment reference', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  v_normalized_code := upper(btrim(p_discount_code));

  update event_discount_code_usages
  set status = 'released', updated_at = v_now
  where payment_reference = p_payment_reference and status = 'reserved';

  select *
  into v_code
  from event_discount_codes
  where event_id = p_event_id
    and upper(code) = v_normalized_code
    and active = true
  for update;

  if not found then
    return query
    select false, 'Invalid discount code', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  if v_code.starts_at is not null and v_now < v_code.starts_at then
    return query
    select false, 'This discount is not active yet', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  if v_code.ends_at is not null and v_now > v_code.ends_at then
    return query
    select false, 'This discount has expired', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  if v_code.applicable_ticket_type_ids is not null and not (p_ticket_type_id = any(v_code.applicable_ticket_type_ids)) then
    return query
    select false, 'This code is not valid for the selected ticket', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  select count(*)::integer
  into v_total_uses
  from event_discount_code_usages u
  where u.discount_code_id = v_code.id
    and (
      u.status = 'applied'
      or (u.status = 'reserved' and (u.expires_at is null or u.expires_at > v_now))
    );

  if v_code.max_uses is not null and v_total_uses >= v_code.max_uses then
    return query
    select false, 'This discount code has reached its usage limit', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  select count(*)::integer
  into v_email_uses
  from event_discount_code_usages u
  where u.discount_code_id = v_code.id
    and lower(u.email) = lower(p_email)
    and (
      u.status = 'applied'
      or (u.status = 'reserved' and (u.expires_at is null or u.expires_at > v_now))
    );

  if v_code.per_email_limit is not null and v_email_uses >= v_code.per_email_limit then
    return query
    select false, 'You have reached the usage limit for this code', null::uuid, null::text, null::text, null::numeric, null::numeric, null::numeric;
    return;
  end if;

  if coalesce(p_original_amount, 0) <= 0 then
    v_discount_amount := 0;
    v_final_amount := 0;
  elsif v_code.discount_type = 'percentage' then
    v_discount_amount := round((p_original_amount * v_code.discount_value / 100)::numeric, 2);
    v_discount_amount := least(v_discount_amount, p_original_amount);
    v_final_amount := greatest(round((p_original_amount - v_discount_amount)::numeric, 2), 0);
  else
    v_discount_amount := least(v_code.discount_value, p_original_amount);
    v_final_amount := greatest(round((p_original_amount - v_discount_amount)::numeric, 2), 0);
  end if;

  insert into event_discount_code_usages (
    discount_code_id,
    event_id,
    ticket_type_id,
    email,
    payment_reference,
    status,
    discount_amount,
    final_amount,
    expires_at
  )
  values (
    v_code.id,
    p_event_id,
    p_ticket_type_id,
    p_email,
    p_payment_reference,
    'reserved',
    v_discount_amount,
    v_final_amount,
    v_now + interval '30 minutes'
  );

  return query
  select true, null::text, v_code.id, v_code.code, v_code.discount_type, v_code.discount_value, v_discount_amount, v_final_amount;
end;
$$;

create or replace function release_event_discount_reservation(
  p_payment_reference text
)
returns void
language plpgsql
security definer
as $$
begin
  if p_payment_reference is null or btrim(p_payment_reference) = '' then
    return;
  end if;

  update event_discount_code_usages
  set status = 'released', updated_at = now()
  where payment_reference = p_payment_reference
    and status = 'reserved';
end;
$$;

create or replace function finalize_event_discount_usage(
  p_payment_reference text,
  p_registration_id uuid,
  p_paid_amount numeric
)
returns table (
  discount_code text,
  discount_amount numeric,
  final_amount numeric
)
language plpgsql
security definer
as $$
declare
  v_usage event_discount_code_usages%rowtype;
  v_final_amount numeric(12,2);
begin
  if p_payment_reference is null or btrim(p_payment_reference) = '' then
    return;
  end if;

  v_final_amount := greatest(coalesce(p_paid_amount, 0), 0);

  update event_discount_code_usages u
  set
    status = 'applied',
    registration_id = p_registration_id,
    expires_at = null,
    final_amount = case when p_paid_amount is null then u.final_amount else v_final_amount end,
    updated_at = now()
  where u.payment_reference = p_payment_reference
    and u.status = 'reserved'
  returning * into v_usage;

  if not found then
    select *
    into v_usage
    from event_discount_code_usages
    where payment_reference = p_payment_reference
      and status = 'applied'
    limit 1;
  end if;

  if not found then
    return;
  end if;

  return query
  select c.code, v_usage.discount_amount, v_usage.final_amount
  from event_discount_codes c
  where c.id = v_usage.discount_code_id;
end;
$$;

create or replace function cleanup_stale_pending_registrations()
returns void
language plpgsql
as $$
begin
  update event_discount_code_usages
  set status = 'released', updated_at = now()
  where status = 'reserved'
    and expires_at is not null
    and expires_at < now();

  delete from event_pending_registrations
  where created_at < now() - interval '30 minutes';
end;
$$;

alter table event_discount_codes enable row level security;
alter table event_discount_code_usages enable row level security;

create policy "Allow all for authenticated" on event_discount_codes for all using (true) with check (true);
create policy "Allow all for authenticated" on event_discount_code_usages for all using (true) with check (true);
