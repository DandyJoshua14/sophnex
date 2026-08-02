-- Add payment tracking columns to event_registrations
alter table event_registrations
  add column if not exists payment_amount numeric(12,2),
  add column if not exists payment_channel text;

-- Index for payment lookups
create index if not exists event_registrations_payment_ref on event_registrations(payment_reference) where payment_reference is not null;
