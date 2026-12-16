-- New paid orders notify the business as well as the buyer. Existing paid orders
-- are not backfilled, so applying this migration never sends a historical batch.
alter table public.email_outbox
  drop constraint email_outbox_kind_check;

alter table public.email_outbox
  add constraint email_outbox_kind_check
  check (kind in ('order_confirmation', 'order_alert', 'dispatch_confirmation', 'contact_alert'));

create or replace function public.enqueue_order_email_outbox() returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    insert into public.email_outbox (kind, entity_id, deduplication_key)
    values ('order_confirmation', new.id, 'order-confirmation:' || new.id::text)
    on conflict (deduplication_key) do nothing;

    insert into public.email_outbox (kind, entity_id, deduplication_key)
    values ('order_alert', new.id, 'order-alert:' || new.id::text)
    on conflict (deduplication_key) do nothing;
  end if;

  if new.fulfilment_status = 'dispatched' and old.fulfilment_status is distinct from 'dispatched' then
    insert into public.email_outbox (kind, entity_id, deduplication_key)
    values ('dispatch_confirmation', new.id, 'dispatch-confirmation:' || new.id::text)
    on conflict (deduplication_key) do nothing;
  end if;

  return new;
end;
$$;
