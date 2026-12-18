-- A paid customer's tracking details are useful as soon as a label is created.
-- Do not infer dispatch from the presence of a tracking reference.
alter table public.email_outbox drop constraint email_outbox_kind_check;
alter table public.email_outbox add constraint email_outbox_kind_check
  check (kind in ('order_confirmation', 'order_alert', 'tracking_update', 'dispatch_confirmation', 'contact_alert'));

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

  if new.payment_status = 'paid'
     and nullif(trim(new.tracking_reference), '') is not null
     and new.tracking_reference is distinct from old.tracking_reference
     and (new.fulfilment_status <> 'dispatched' or old.fulfilment_status = 'dispatched') then
    insert into public.email_outbox (kind, entity_id, deduplication_key)
    values ('tracking_update', new.id, 'tracking-update:' || new.id::text)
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

drop trigger if exists enqueue_order_email_outbox on public.orders;
create trigger enqueue_order_email_outbox
after update of payment_status, fulfilment_status, tracking_reference on public.orders
for each row execute function public.enqueue_order_email_outbox();

create or replace function public.admin_set_fulfilment(
  p_order_id uuid,
  p_status text,
  p_actor_id uuid,
  p_actor_name text,
  p_carrier text default '',
  p_tracking_reference text default '',
  p_cancellation_reason text default ''
) returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_previous text;
begin
  select fulfilment_status into v_previous from public.orders where id = p_order_id for update;
  if not found then return false; end if;
  if v_previous = 'cancelled' then raise exception 'Cancelled orders cannot be changed'; end if;
  if p_status = 'cancelled' and (v_previous not in ('new', 'in_production') or char_length(trim(p_cancellation_reason)) < 3) then
    raise exception 'Cancellation is not allowed';
  end if;
  if p_status = 'dispatched' and (char_length(trim(p_carrier)) = 0 or char_length(trim(p_tracking_reference)) = 0) then
    raise exception 'Carrier and tracking reference are required';
  end if;
  if not (
    (v_previous = 'new' and p_status in ('new', 'in_production', 'dispatched', 'cancelled')) or
    (v_previous = 'in_production' and p_status in ('in_production', 'dispatched', 'cancelled')) or
    (v_previous = 'dispatched' and p_status = 'dispatched')
  ) then raise exception 'Invalid fulfilment transition'; end if;

  update public.orders set
    fulfilment_status = p_status,
    carrier = case when p_status = 'dispatched' then trim(p_carrier) else carrier end,
    tracking_reference = case when p_status = 'dispatched' then trim(p_tracking_reference) else tracking_reference end,
    dispatched_at = case when p_status = 'dispatched' then coalesce(dispatched_at, now()) else dispatched_at end,
    cancelled_at = case when p_status = 'cancelled' then now() else cancelled_at end,
    cancellation_reason = case when p_status = 'cancelled' then trim(p_cancellation_reason) else cancellation_reason end,
    cancelled_by = case when p_status = 'cancelled' then p_actor_id else cancelled_by end,
    updated_at = now()
  where id = p_order_id;

  if v_previous <> p_status then
    insert into public.order_events (order_id, event_type, title, actor_id, actor_name, previous_value, next_value)
    values (p_order_id, 'fulfilment_updated', 'Fulfilment status updated', p_actor_id, p_actor_name,
      jsonb_build_object('status', v_previous), jsonb_build_object('status', p_status));
  end if;
  return true;
end;
$$;
