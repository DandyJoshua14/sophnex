-- Staff WhatsApp numbers for payment alerts.
--
-- When a payment is recorded against a terminal, the shop's assigned staff
-- with a WhatsApp number receive an instant alert (Meta WhatsApp Cloud API,
-- configured via WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID).
-- Virtual terminals additionally get native WhatsApp alerts from Paystack
-- itself via their destination numbers.

alter table public.staff
  add column if not exists whatsapp_number text;
