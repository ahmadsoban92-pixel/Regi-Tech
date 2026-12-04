-- Paid website orders enter Click & Drop without postage, so staff choose the service there.
create table public.royal_mail_order_imports (
  order_id uuid primary key references public.orders(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'retry', 'imported', 'failed')),
  external_order_id bigint unique check (external_order_id > 0),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  claim_token uuid,
  next_attempt_at timestamptz not null default now(),
  processing_started_at timestamptz,
  last_error text not null default '',
  imported_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint royal_mail_imported_has_id check (status <> 'imported' or external_order_id is not null)
);

create index royal_mail_order_imports_claim_idx
  on public.royal_mail_order_imports (status, next_attempt_at, created_at);
alter table public.royal_mail_order_imports enable row level security;
revoke all on public.royal_mail_order_imports from public, anon, authenticated;
grant select, insert, update on public.royal_mail_order_imports to service_role;

create function public.enqueue_royal_mail_order_import() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid'
     and not exists (select 1 from public.royal_mail_shipments where order_id = new.id) then
    insert into public.royal_mail_order_imports (order_id) values (new.id)
    on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger enqueue_royal_mail_order_import
after update of payment_status on public.orders
for each row execute function public.enqueue_royal_mail_order_import();
revoke all on function public.enqueue_royal_mail_order_import() from public, anon, authenticated;

create function public.claim_royal_mail_order_imports(p_limit integer default 5)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare result jsonb;
begin
  if p_limit not between 1 and 20 then raise exception 'Invalid batch size'; end if;
  with selected as (
    select order_id from public.royal_mail_order_imports
    where (status in ('pending', 'retry') and next_attempt_at <= now())
       or (status = 'processing' and processing_started_at < now() - interval '5 minutes')
    order by created_at
    limit p_limit for update skip locked
  ), claimed as (
    update public.royal_mail_order_imports as item
    set status = 'processing', attempt_count = attempt_count + 1,
        claim_token = gen_random_uuid(), processing_started_at = now(), updated_at = now()
    from selected where item.order_id = selected.order_id
    returning item.order_id, item.claim_token
  )
  select coalesce(jsonb_agg(to_jsonb(claimed)), '[]'::jsonb) into result from claimed;
  return result;
end;
$$;

create function public.complete_royal_mail_order_import(
  p_order_id uuid, p_claim_token uuid, p_external_order_id bigint
) returns boolean language plpgsql security invoker set search_path = public as $$
begin
  if p_external_order_id <= 0 then raise exception 'Invalid Royal Mail order'; end if;
  update public.royal_mail_order_imports
  set status = 'imported', external_order_id = p_external_order_id,
      claim_token = null, processing_started_at = null, last_error = '',
      imported_at = now(), updated_at = now()
  where order_id = p_order_id and claim_token = p_claim_token and status = 'processing';
  if not found then return false; end if;
  insert into public.order_events (order_id, event_type, title, actor_name, source_key, next_value)
  values (p_order_id, 'royal_mail_imported', 'Order imported into Click & Drop', 'System',
          'royal-mail-import:' || p_order_id::text, jsonb_build_object('externalOrderId', p_external_order_id))
  on conflict (source_key) do nothing;
  return true;
end;
$$;

create function public.fail_royal_mail_order_import(
  p_order_id uuid, p_claim_token uuid, p_error text, p_permanent boolean default false
) returns boolean language plpgsql security invoker set search_path = public as $$
begin
  update public.royal_mail_order_imports
  set status = case when p_permanent or attempt_count >= 8 then 'failed' else 'retry' end,
      claim_token = null, processing_started_at = null,
      next_attempt_at = now() + make_interval(mins => least(60, power(2, least(attempt_count, 6))::integer)),
      last_error = left(p_error, 160), updated_at = now()
  where order_id = p_order_id and claim_token = p_claim_token and status = 'processing';
  return found;
end;
$$;

create function public.retry_royal_mail_order_import(p_order_id uuid)
returns boolean language plpgsql security invoker set search_path = public as $$
begin
  update public.royal_mail_order_imports as item
  set status = 'pending', attempt_count = 0, next_attempt_at = now(),
      processing_started_at = null, last_error = '', updated_at = now()
  from public.orders as order_record
  where item.order_id = p_order_id and item.status = 'failed'
    and order_record.id = p_order_id and order_record.payment_status = 'paid'
    and order_record.fulfilment_status not in ('cancelled', 'dispatched');
  return found;
end;
$$;

revoke all on function public.claim_royal_mail_order_imports(integer) from public, anon, authenticated;
revoke all on function public.complete_royal_mail_order_import(uuid, uuid, bigint) from public, anon, authenticated;
revoke all on function public.fail_royal_mail_order_import(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.retry_royal_mail_order_import(uuid) from public, anon, authenticated;
grant execute on function public.claim_royal_mail_order_imports(integer) to service_role;
grant execute on function public.complete_royal_mail_order_import(uuid, uuid, bigint) to service_role;
grant execute on function public.fail_royal_mail_order_import(uuid, uuid, text, boolean) to service_role;
grant execute on function public.retry_royal_mail_order_import(uuid) to service_role;
