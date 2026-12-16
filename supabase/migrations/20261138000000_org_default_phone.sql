-- Organisation default phone number (owner's WhatsApp, set during Finish
-- Setup). Used as the bootstrap destination when creating Paystack virtual
-- terminals, which then sync destinations from shop staff assignments.

alter table public.organisations
  add column if not exists default_phone_number text;
