-- The server calls this only after Stripe confirms the old Checkout session is expired.
-- A row lock prevents a concurrent paid webhook from losing the promotion use.
create function public.supersede_unpaid_promotion_checkout(p_order_id uuid, p_session_id text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare v_status text;
begin
  select payment_status into v_status from public.orders
    where id = p_order_id and stripe_checkout_session_id = p_session_id for update;
  if v_status not in ('pending_payment', 'expired') then return false; end if;
  if not exists (
    select 1 from public.payment_attempts
    where order_id = p_order_id and stripe_checkout_session_id = p_session_id and status in ('open', 'expired')
  ) then return false; end if;

  update public.payment_attempts set status = 'expired', updated_at = now()
    where order_id = p_order_id and stripe_checkout_session_id = p_session_id and status = 'open';
  update public.orders set payment_status = 'expired', updated_at = now() where id = p_order_id;
  delete from public.promotion_uses where order_id = p_order_id and status = 'reserved';
  insert into public.order_events (order_id, event_type, title, actor_name, next_value, source_key)
    values (p_order_id, 'payment_updated', 'Unpaid checkout replaced', 'System',
      jsonb_build_object('status', 'expired'), 'checkout-replaced:' || p_session_id)
    on conflict (source_key) do nothing;
  return true;
end $$;

revoke all on function public.supersede_unpaid_promotion_checkout(uuid, text) from public, anon, authenticated;
grant execute on function public.supersede_unpaid_promotion_checkout(uuid, text) to service_role;
