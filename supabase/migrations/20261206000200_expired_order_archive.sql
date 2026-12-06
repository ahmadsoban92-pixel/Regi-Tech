-- Expired orders remain auditable and can be restored; only their list visibility changes.
alter table public.orders add column archived_at timestamptz;
create index orders_archived_at_idx on public.orders (archived_at) where archived_at is not null;

create function public.clear_order_archive_on_payment() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.payment_status is distinct from 'expired' then new.archived_at := null; end if;
  return new;
end $$;
create trigger clear_order_archive_on_payment before update of payment_status on public.orders
  for each row execute function public.clear_order_archive_on_payment();

create function public.set_expired_order_archive(p_order_id uuid, p_archive boolean, p_actor_id uuid, p_actor_name text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare v_status text; v_archived_at timestamptz;
begin
  select payment_status, archived_at into v_status, v_archived_at
    from public.orders where id = p_order_id for update;
  if v_status is distinct from 'expired' then return false; end if;
  if (v_archived_at is not null) = p_archive then return true; end if;
  update public.orders set archived_at = case when p_archive then now() else null end, updated_at = now()
    where id = p_order_id;
  insert into public.order_events (order_id, event_type, title, actor_id, actor_name, next_value)
    values (p_order_id, 'archive_updated', case when p_archive then 'Expired order archived' else 'Expired order restored' end,
      p_actor_id, p_actor_name, jsonb_build_object('archived', p_archive));
  return true;
end $$;
revoke all on function public.set_expired_order_archive(uuid, boolean, uuid, text) from public, anon, authenticated;
grant execute on function public.set_expired_order_archive(uuid, boolean, uuid, text) to service_role;

-- Keep the existing RPC arguments so older app releases remain compatible.
drop function public.admin_list_orders(text, text, timestamptz, timestamptz, text, text, text, integer, integer);
create function public.admin_list_orders(
  p_query text default '',
  p_registration text default '',
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_payment_status text default null,
  p_fulfilment_status text default null,
  p_verification_status text default null,
  p_page integer default 1,
  p_page_size integer default 25
) returns table (
  id uuid,
  reference text,
  created_at timestamptz,
  payment_status text,
  verification_status text,
  fulfilment_status text,
  customer jsonb,
  delivery_address jsonb,
  billing_address jsonb,
  subtotal_pence integer,
  delivery_pence integer,
  total_pence integer,
  currency text,
  order_notes text,
  carrier text,
  tracking_reference text,
  archived_at timestamptz,
  total_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with filtered as (
    select o.*
    from public.orders o
    where (p_from is null or o.created_at >= p_from)
      and (p_to is null or o.created_at <= p_to)
      and ((p_payment_status = 'archived' and o.archived_at is not null)
        or (p_payment_status is distinct from 'archived' and o.archived_at is null
          and (p_payment_status is null or o.payment_status = p_payment_status)))
      and (p_fulfilment_status is null or o.fulfilment_status = p_fulfilment_status)
      and (p_verification_status is null or o.verification_status = p_verification_status)
      and (
        nullif(trim(p_query), '') is null
        or o.reference ilike '%' || trim(p_query) || '%'
        or coalesce(o.customer ->> 'firstName', '') ilike '%' || trim(p_query) || '%'
        or coalesce(o.customer ->> 'lastName', '') ilike '%' || trim(p_query) || '%'
        or coalesce(o.customer ->> 'email', '') ilike '%' || trim(p_query) || '%'
        or exists (
          select 1
          from public.order_items oi
          where oi.order_id = o.id
            and (
              coalesce(oi.configuration ->> 'registration', '') ilike '%' || trim(p_query) || '%'
              or (
                nullif(regexp_replace(lower(p_query), '[^a-z0-9]', '', 'g'), '') is not null
                and regexp_replace(lower(coalesce(oi.configuration ->> 'registration', '')), '[^a-z0-9]', '', 'g')
                  like '%' || regexp_replace(lower(p_query), '[^a-z0-9]', '', 'g') || '%'
              )
              or coalesce(oi.configuration ->> 'productName', '') ilike '%' || trim(p_query) || '%'
            )
        )
      )
      and (
        nullif(trim(p_registration), '') is null
        or exists (
          select 1
          from public.order_items oi
          where oi.order_id = o.id
            and nullif(regexp_replace(lower(p_registration), '[^a-z0-9]', '', 'g'), '') is not null
            and regexp_replace(lower(coalesce(oi.configuration ->> 'registration', '')), '[^a-z0-9]', '', 'g')
              = regexp_replace(lower(p_registration), '[^a-z0-9]', '', 'g')
        )
      )
  )
  select
    f.id,
    f.reference,
    f.created_at,
    f.payment_status,
    f.verification_status,
    f.fulfilment_status,
    f.customer,
    f.delivery_address,
    f.billing_address,
    f.subtotal_pence,
    f.delivery_pence,
    f.total_pence,
    f.currency,
    f.order_notes,
    f.carrier,
    f.tracking_reference,
    f.archived_at,
    count(*) over () as total_count
  from filtered f
  order by f.created_at desc
  offset (greatest(p_page, 1) - 1) * least(greatest(p_page_size, 1), 100)
  limit least(greatest(p_page_size, 1), 100);
$$;

revoke all on function public.admin_list_orders(text, text, timestamptz, timestamptz, text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.admin_list_orders(text, text, timestamptz, timestamptz, text, text, text, integer, integer)
  to service_role;
