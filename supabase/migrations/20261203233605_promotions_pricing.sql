-- Pricing and promotions are server-managed; public clients never access these tables directly.
create table public.pricing_catalog (
  id boolean primary key default true check (id),
  revision integer not null default 1 check (revision > 0),
  active_prices jsonb not null,
  draft_prices jsonb,
  updated_at timestamptz not null default now()
);

insert into public.pricing_catalog (id, active_prices) values (true, '{
  "base:hand-crafted-show-plate":1799,"base:2d-road-legal":1399,"base:2d-show-plate":1499,
  "base:crystal-3d":2199,"base:black-4d":1899,"size:Custom":300,
  "border:Black":200,"border:Mirror Silver":500,
  "logo:BMW":200,"logo:Ducati":200,"logo:Harley-Davidson":200,"logo:Honda":200,
  "logo:Kawasaki":200,"logo:Triumph":200,"logo:KTM":200,"logo:Other Logo":200,
  "slogan":200,"flag:uk":200,"flag:eng":200,"flag:cymru":200,"flag:sco":200,
  "fixing:fixing-kit":100,"fixing:adhesive-kit":100,"fixing:complete-bundle":200
}'::jsonb);

create table public.pricing_history (
  revision integer primary key,
  prices jsonb not null,
  actor_id uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now()
);

insert into public.pricing_history (revision, prices)
select revision, active_prices from public.pricing_catalog where id = true;

create function public.publish_pricing(p_actor_id uuid, p_expected_revision integer, p_expected_updated_at timestamptz)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_revision integer; v_prices jsonb;
begin
  if not exists (select 1 from public.admin_users where user_id = p_actor_id and active and role = 'owner') then
    raise exception 'Owner access required';
  end if;
  update public.pricing_catalog set revision = revision + 1, active_prices = draft_prices,
    draft_prices = null, updated_at = now()
    where id = true and revision = p_expected_revision and updated_at = p_expected_updated_at and draft_prices is not null
    returning revision, active_prices into v_revision, v_prices;
  if v_revision is null then raise exception 'Price draft changed or is missing'; end if;
  insert into public.pricing_history (revision, prices, actor_id) values (v_revision, v_prices, p_actor_id);
  return v_revision;
end $$;

create table public.stripe_customers (
  normalized_email text primary key check (normalized_email = lower(btrim(normalized_email))),
  stripe_customer_id text unique,
  created_at timestamptz not null default now()
);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  stripe_coupon_id text not null unique,
  stripe_promotion_id text not null unique,
  kind text not null check (kind in ('percent','fixed')),
  value integer not null check (value > 0),
  expires_at timestamptz,
  max_redemptions integer check (max_redemptions > 0),
  minimum_pence integer check (minimum_pence >= 0),
  first_time_only boolean not null default false,
  once_per_customer boolean not null default false,
  constraint first_time_reserves_email check (not first_time_only or once_per_customer),
  active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.promotion_banner (
  id boolean primary key default true check (id),
  promotion_id uuid references public.promotions(id) on delete set null,
  message text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.promotion_banner (id) values (true);

alter table public.orders
  add column customer_email_normalized text generated always as (lower(btrim(customer->>'email'))) stored,
  add column pricing_revision integer not null default 1 check (pricing_revision > 0),
  add column applied_promotion_id uuid references public.promotions(id),
  add column applied_promotion_code text;
create index orders_paid_customer_email_idx on public.orders (customer_email_normalized)
  where payment_status = 'paid';
create index orders_paid_promotion_idx on public.orders (applied_promotion_id, customer_email_normalized)
  where payment_status = 'paid' and applied_promotion_id is not null;

create table public.promotion_uses (
  promotion_id uuid not null references public.promotions(id),
  normalized_email text not null,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null check (status in ('reserved','paid')),
  first_time_only boolean not null default false,
  expires_at timestamptz not null,
  primary key (promotion_id, normalized_email)
);
create unique index one_open_first_time_checkout_per_email
  on public.promotion_uses (normalized_email)
  where status = 'reserved' and first_time_only;

create function public.reserve_promotion_use(p_promotion_id uuid, p_email text, p_order_id uuid, p_expires_at timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer; v_first_time boolean;
begin
  select first_time_only into v_first_time from public.promotions where id = p_promotion_id;
  if v_first_time is null then return false; end if;
  if v_first_time and exists (select 1 from public.orders where customer_email_normalized = p_email and payment_status = 'paid') then
    return false;
  end if;
  insert into public.promotion_uses (promotion_id, normalized_email, order_id, status, first_time_only, expires_at)
    values (p_promotion_id, p_email, p_order_id, 'reserved', v_first_time, p_expires_at)
    on conflict (promotion_id, normalized_email) do update
      set order_id = excluded.order_id, expires_at = excluded.expires_at, status = 'reserved', first_time_only = excluded.first_time_only
      where public.promotion_uses.status = 'reserved'
        and public.promotion_uses.order_id = excluded.order_id;
  get diagnostics v_count = row_count;
  return v_count = 1;
exception when unique_violation then
  return false;
end $$;

create function public.finish_promotion_use(p_order_id uuid, p_paid boolean, p_session_id text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_paid then
    update public.promotion_uses set status = 'paid' where order_id = p_order_id;
  else
    delete from public.promotion_uses where order_id = p_order_id and status = 'reserved'
      and (p_session_id is null or exists (
        select 1 from public.orders where id = p_order_id and stripe_checkout_session_id = p_session_id
      ));
  end if;
end $$;

alter table public.pricing_catalog enable row level security;
alter table public.pricing_history enable row level security;
alter table public.stripe_customers enable row level security;
alter table public.promotions enable row level security;
alter table public.promotion_banner enable row level security;
alter table public.promotion_uses enable row level security;
revoke all on public.pricing_catalog, public.pricing_history, public.stripe_customers,
  public.promotions, public.promotion_banner, public.promotion_uses from public, anon, authenticated;
grant select, insert, update, delete on public.pricing_catalog, public.pricing_history,
  public.stripe_customers, public.promotions, public.promotion_banner, public.promotion_uses to service_role;
revoke all on function public.publish_pricing(uuid, integer, timestamptz),
  public.reserve_promotion_use(uuid, text, uuid, timestamptz), public.finish_promotion_use(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function public.publish_pricing(uuid, integer, timestamptz),
  public.reserve_promotion_use(uuid, text, uuid, timestamptz), public.finish_promotion_use(uuid, boolean, text)
  to service_role;
