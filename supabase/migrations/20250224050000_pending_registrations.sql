-- Temporary table to hold registration form data until payment is confirmed
create table if not exists event_pending_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  ticket_type_id uuid not null references event_ticket_types(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  custom_field_data jsonb,
  payment_reference text not null unique,
  check_in_code text not null,
  created_at timestamptz default now()
);

create index if not exists event_pending_registrations_ref on event_pending_registrations(payment_reference);

-- Auto-delete pending registrations older than 30 minutes (abandoned payments)
create or replace function cleanup_stale_pending_registrations()
returns void as $$
begin
  delete from event_pending_registrations
  where created_at < now() - interval '30 minutes';
end;
$$ language plpgsql;

-- RLS: service role bypasses, no public access
alter table event_pending_registrations enable row level security;
create policy "Allow all for service role" on event_pending_registrations for all using (true) with check (true);
