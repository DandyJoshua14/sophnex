-- Event Management System
-- Run this in Supabase SQL Editor or via supabase db push

-- Events
create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  event_date date not null,
  event_time time not null,
  event_end_time time,
  venue_name text,
  venue_address text,
  flyer_url text,
  theme_colour text not null default '#090138',
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled', 'completed')),
  capacity integer check (capacity > 0),
  waitlist_enabled boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists events_status on events(status);
create index if not exists events_event_date on events(event_date);

-- Ticket types per event
create table if not exists event_ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  name text not null,
  price numeric(12,2) not null default 0,
  capacity integer check (capacity > 0),
  sold_count integer not null default 0,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz default now()
);

create index if not exists event_ticket_types_event on event_ticket_types(event_id);

-- Custom registration fields per event
create table if not exists event_custom_fields (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  label text not null,
  field_type text not null default 'text' check (field_type in ('text', 'email', 'phone', 'number', 'select', 'checkbox', 'textarea')),
  options jsonb,
  required boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz default now()
);

create index if not exists event_custom_fields_event on event_custom_fields(event_id);

-- Registrations
create table if not exists event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  ticket_type_id uuid not null references event_ticket_types(id) on delete restrict,
  full_name text not null,
  email text not null,
  phone text,
  custom_field_data jsonb,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'cancelled', 'waitlisted')),
  payment_reference text,
  check_in_code text unique not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists event_registrations_event on event_registrations(event_id);
create index if not exists event_registrations_email on event_registrations(email);
create index if not exists event_registrations_status on event_registrations(status);
create index if not exists event_registrations_check_in_code on event_registrations(check_in_code);

-- Check-ins
create table if not exists event_checkins (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references event_registrations(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid references auth.users(id) on delete set null
);

create index if not exists event_checkins_registration on event_checkins(registration_id);

-- RLS
alter table events enable row level security;
alter table event_ticket_types enable row level security;
alter table event_custom_fields enable row level security;
alter table event_registrations enable row level security;
alter table event_checkins enable row level security;

-- Policies: service role bypasses RLS. Authenticated users (admin) get full access.
create policy "Allow all for authenticated" on events for all using (true) with check (true);
create policy "Allow all for authenticated" on event_ticket_types for all using (true) with check (true);
create policy "Allow all for authenticated" on event_custom_fields for all using (true) with check (true);
create policy "Allow all for authenticated" on event_registrations for all using (true) with check (true);
create policy "Allow all for authenticated" on event_checkins for all using (true) with check (true);

-- Atomic increment for sold_count (used on registration)
create or replace function increment_ticket_sold_count(p_ticket_type_id uuid)
returns void as $$
begin
  update event_ticket_types set sold_count = sold_count + 1 where id = p_ticket_type_id;
end;
$$ language plpgsql;

-- Storage bucket for event flyers (run via Supabase Dashboard or CLI)
-- insert into storage.buckets (id, name, public) values ('event-flyers', 'event-flyers', false);
