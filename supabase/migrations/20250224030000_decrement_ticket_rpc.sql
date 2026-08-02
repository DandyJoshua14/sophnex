create or replace function decrement_ticket_sold_count(p_ticket_type_id uuid)
returns void as $$
begin
  update event_ticket_types
  set sold_count = GREATEST(sold_count - 1, 0),
      updated_at = now()
  where id = p_ticket_type_id;
end;
$$ language plpgsql;