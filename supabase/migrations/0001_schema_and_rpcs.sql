-- 0001_schema_and_rpcs.sql
-- Tamm: Iraqi Micro-Services Marketplace (Khamsat-Inspired MVP)
-- All money is stored as integer BIGINT IQD.

create extension if not exists "pgcrypto";

-- ============================================================================
-- ENUMS
-- ============================================================================
create type user_role as enum ('user', 'admin');

create type service_status as enum (
  'draft',
  'pending_review',
  'active',
  'paused',
  'rejected'
);

create type order_status as enum (
  'awaiting_requirements',
  'in_progress',
  'delivered',
  'revision',
  'completed',
  'disputed',
  'cancelled'
);

create type transfer_type as enum ('deposit', 'withdrawal');

create type transfer_method as enum ('zaincash', 'qicard');

create type transfer_status as enum ('pending', 'approved', 'rejected');

create type dispute_status as enum ('open', 'resolved_release', 'resolved_refund');

create type ledger_entry_type as enum (
  'deposit_credit',
  'withdrawal_hold',
  'withdrawal_finalize',
  'withdrawal_refund',
  'escrow_hold',
  'escrow_release_seller',
  'escrow_release_fee',
  'escrow_refund'
);

-- ============================================================================
-- PLATFORM SETTINGS (Single-row config)
-- ============================================================================
create table platform_settings (
  id smallint primary key default 1 check (id = 1),
  platform_fee_percent smallint not null default 15 check (platform_fee_percent between 0 and 50),
  min_transfer_iqd bigint not null default 10000 check (min_transfer_iqd > 0),
  iqd_per_usd integer not null default 1550 check (iqd_per_usd > 0),
  auto_release_hours smallint not null default 72 check (auto_release_hours > 0),
  payout_hold_days smallint not null default 0 check (payout_hold_days >= 0),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- PROFILES & WALLETS
-- ============================================================================
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role user_role not null default 'user',
  full_name text not null default '',
  username text unique,
  bio text not null default '',
  avatar_url text,
  phone text,
  governorate text not null default 'بغداد',
  is_kyc_verified boolean not null default false,
  rating_avg numeric(3, 2) not null default 0.00 check (rating_avg between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  completed_orders_count integer not null default 0 check (completed_orders_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table wallets (
  id uuid primary key default gen_random_uuid(),
  -- NULL user_id is reserved exclusively for the singleton platform fee wallet.
  user_id uuid unique references profiles (id) on delete restrict,
  is_platform boolean not null default false,
  available_iqd bigint not null default 0 check (available_iqd >= 0),
  held_iqd bigint not null default 0 check (held_iqd >= 0),
  updated_at timestamptz not null default now(),
  constraint wallets_owner_check check (
    (is_platform = true and user_id is null) or (is_platform = false and user_id is not null)
  )
);

create unique index wallets_single_platform_idx on wallets (is_platform) where is_platform = true;

-- Auto-create profile + wallet on signup
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.phone
  )
  on conflict (id) do nothing;

  insert into wallets (user_id, is_platform)
  values (new.id, false)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============================================================================
-- CATEGORIES & SERVICES
-- ============================================================================
create table categories (
  id serial primary key,
  slug text not null unique,
  name_ar text not null,
  icon text not null default 'Briefcase',
  sort_order smallint not null default 0,
  is_active boolean not null default true
);

create table services (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references profiles (id) on delete cascade,
  category_id integer not null references categories (id) on delete restrict,
  title text not null check (char_length(title) between 8 and 140),
  description text not null check (char_length(description) >= 30),
  buyer_instructions text not null default '',
  price_iqd bigint not null check (price_iqd >= 5000),
  delivery_days smallint not null check (delivery_days between 1 and 90),
  governorate text not null default 'بغداد',
  thumbnail_url text,
  gallery_urls jsonb not null default '[]'::jsonb,
  -- Array of { id, title, price_iqd, extra_days }
  extras jsonb not null default '[]'::jsonb,
  status service_status not null default 'draft',
  rejection_reason text,
  is_featured boolean not null default false,
  orders_count integer not null default 0 check (orders_count >= 0),
  rating_avg numeric(3, 2) not null default 0.00 check (rating_avg between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index services_catalog_idx on services (status, category_id, price_iqd, delivery_days);
create index services_seller_idx on services (seller_id, status);
create index services_governorate_idx on services (governorate) where status = 'active';

-- ============================================================================
-- ORDERS, DELIVERABLES, MESSAGES, DISPUTES, REVIEWS
-- ============================================================================
create table orders (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references services (id) on delete restrict,
  buyer_id uuid not null references profiles (id) on delete restrict,
  seller_id uuid not null references profiles (id) on delete restrict,
  status order_status not null default 'awaiting_requirements',
  base_price_iqd bigint not null check (base_price_iqd > 0),
  extras_price_iqd bigint not null default 0 check (extras_price_iqd >= 0),
  selected_extras jsonb not null default '[]'::jsonb,
  total_price_iqd bigint not null check (total_price_iqd = base_price_iqd + extras_price_iqd),
  platform_fee_percent smallint not null check (platform_fee_percent between 0 and 50),
  platform_fee_iqd bigint not null check (platform_fee_iqd >= 0),
  seller_net_iqd bigint not null check (seller_net_iqd = total_price_iqd - platform_fee_iqd),
  fx_iqd_per_usd integer not null default 1550 check (fx_iqd_per_usd > 0),
  delivery_days smallint not null check (delivery_days >= 1),
  requirements text,
  due_at timestamptz,
  delivered_at timestamptz,
  auto_release_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  idempotency_key text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_distinct_parties check (buyer_id <> seller_id)
);

create index orders_buyer_idx on orders (buyer_id, created_at desc);
create index orders_seller_idx on orders (seller_id, created_at desc);
create index orders_auto_release_idx on orders (auto_release_at)
  where status = 'delivered' and auto_release_at is not null;

create table order_deliverables (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  uploaded_by uuid not null references profiles (id) on delete restrict,
  r2_key text not null unique,
  file_name text not null,
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create table order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  sender_id uuid not null references profiles (id) on delete restrict,
  body text not null check (char_length(body) between 1 and 2000),
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create index order_messages_order_idx on order_messages (order_id, created_at asc);

create table disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders (id) on delete restrict,
  opened_by uuid not null references profiles (id) on delete restrict,
  reason text not null check (char_length(reason) between 10 and 1500),
  status dispute_status not null default 'open',
  resolution_note text,
  resolved_by uuid references profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders (id) on delete restrict,
  service_id uuid not null references services (id) on delete restrict,
  buyer_id uuid not null references profiles (id) on delete restrict,
  seller_id uuid not null references profiles (id) on delete restrict,
  quality_score smallint not null check (quality_score between 1 and 5),
  communication_score smallint not null check (communication_score between 1 and 5),
  ontime_score smallint not null check (ontime_score between 1 and 5),
  rating_avg numeric(3, 2) generated always as (
    round((quality_score + communication_score + ontime_score)::numeric / 3.0, 2)
  ) stored,
  comment text not null default '',
  seller_reply text,
  seller_replied_at timestamptz,
  created_at timestamptz not null default now()
);

create index reviews_service_idx on reviews (service_id, created_at desc);
create index reviews_seller_idx on reviews (seller_id, created_at desc);

-- ============================================================================
-- APPEND-ONLY LEDGER & MANUAL WALLET TRANSFERS (ZainCash / QiCard)
-- ============================================================================
create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references wallets (id) on delete restrict,
  order_id uuid references orders (id) on delete restrict,
  transfer_id uuid,
  entry_type ledger_entry_type not null,
  available_delta_iqd bigint not null default 0,
  held_delta_iqd bigint not null default 0,
  description text not null default '',
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index ledger_wallet_idx on ledger_entries (wallet_id, created_at desc);

create table wallet_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete restrict,
  wallet_id uuid not null references wallets (id) on delete restrict,
  transfer_type transfer_type not null,
  method transfer_method not null,
  amount_iqd bigint not null check (amount_iqd > 0),
  account_reference text not null check (char_length(account_reference) >= 5),
  receipt_r2_key text,
  status transfer_status not null default 'pending',
  admin_note text,
  reviewed_by uuid references profiles (id) on delete set null,
  reviewed_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index wallet_transfers_user_idx on wallet_transfers (user_id, created_at desc);
create index wallet_transfers_status_idx on wallet_transfers (status, created_at asc);

alter table ledger_entries
  add constraint ledger_entries_transfer_fk
  foreign key (transfer_id) references wallet_transfers (id) on delete restrict;

-- ============================================================================
-- TRIGGERS: APPEND-ONLY LEDGER, UPDATED_AT, CONTACT-LEAK PROTECTION
-- ============================================================================
create or replace function prevent_ledger_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'ledger_entries is append-only and cannot be modified or deleted';
end;
$$;

create trigger ledger_entries_no_update
  before update or delete on ledger_entries
  for each row execute function prevent_ledger_mutation();

create or replace function touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on profiles
  for each row execute function touch_updated_at();
create trigger services_touch_updated_at before update on services
  for each row execute function touch_updated_at();
create trigger orders_touch_updated_at before update on orders
  for each row execute function touch_updated_at();
create trigger wallets_touch_updated_at before update on wallets
  for each row execute function touch_updated_at();

-- Normalize Arabic-Indic (٠-٩) & Eastern Arabic (۰-۹) digits and block contact leaks
-- while the order is awaiting_requirements (pre-in_progress).
create or replace function block_contact_leak_pre_start()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status order_status;
  v_normalized text;
begin
  if new.is_system then
    return new;
  end if;

  select status into v_status from orders where id = new.order_id;
  if v_status = 'awaiting_requirements' then
    v_normalized := translate(
      lower(new.body),
      '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
      '01234567890123456789'
    );
    -- Remove common separators inside phone numbers (spaces, dashes, dots)
    if regexp_replace(v_normalized, '[\s\-\.\(\)]+', '', 'g') ~ '(07[3-9][0-9]{8}|\+?9647[3-9][0-9]{8})'
       or v_normalized ~ '(wa\.me|t\.me|whatsapp|telegram|@[a-z0-9_]{3,}|واتساب|واتس|تيليجرام|تليجرام)' then
      raise exception 'CONTACT_LEAK_BLOCKED: يمنع تبادل أرقام الهواتف أو وسائل التواصل الخارجية قبل بدء تنفيذ الطلب';
    end if;
  end if;
  return new;
end;
$$;

create trigger order_messages_contact_guard
  before insert on order_messages
  for each row execute function block_contact_leak_pre_start();

-- ============================================================================
-- HELPER: CHECK ADMIN
-- ============================================================================
create or replace function is_admin(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from profiles where id = p_uid and role = 'admin');
$$;

-- ============================================================================
-- ATOMIC ESCROW & WALLET RPCs (SECURITY DEFINER, SET search_path = public)
-- ============================================================================

create or replace function create_order_with_escrow(
  p_service_id uuid,
  p_selected_extra_ids jsonb default '[]'::jsonb,
  p_idempotency_key text default null
)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_buyer_id uuid := auth.uid();
  v_existing orders;
  v_service services;
  v_settings platform_settings;
  v_wallet wallets;
  v_extra jsonb;
  v_selected_extras jsonb := '[]'::jsonb;
  v_extras_price bigint := 0;
  v_extra_days integer := 0;
  v_total bigint;
  v_fee bigint;
  v_net bigint;
  v_order orders;
  v_idem text;
begin
  if v_buyer_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  v_idem := coalesce(nullif(trim(p_idempotency_key), ''), gen_random_uuid()::text);

  select * into v_existing from orders where idempotency_key = v_idem;
  if found then
    if v_existing.buyer_id <> v_buyer_id then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return v_existing;
  end if;

  select * into v_service from services where id = p_service_id and status = 'active';
  if not found then
    raise exception 'SERVICE_NOT_AVAILABLE';
  end if;
  if v_service.seller_id = v_buyer_id then
    raise exception 'CANNOT_BUY_OWN_SERVICE';
  end if;

  select * into v_settings from platform_settings where id = 1;

  -- Strictly recompute extras from database definition
  if jsonb_typeof(p_selected_extra_ids) = 'array' and jsonb_array_length(p_selected_extra_ids) > 0 then
    for v_extra in
      select e
      from jsonb_array_elements(v_service.extras) as e
      where (e ->> 'id') in (select jsonb_array_elements_text(p_selected_extra_ids))
    loop
      v_extras_price := v_extras_price + coalesce((v_extra ->> 'price_iqd')::bigint, 0);
      v_extra_days := v_extra_days + coalesce((v_extra ->> 'extra_days')::integer, 0);
      v_selected_extras := v_selected_extras || jsonb_build_array(v_extra);
    end loop;
  end if;

  v_total := v_service.price_iqd + v_extras_price;
  v_fee := (v_total * v_settings.platform_fee_percent) / 100;
  v_net := v_total - v_fee;

  select * into v_wallet from wallets where user_id = v_buyer_id for update;
  if not found then
    raise exception 'WALLET_NOT_FOUND';
  end if;
  if v_wallet.available_iqd < v_total then
    raise exception 'INSUFFICIENT_FUNDS';
  end if;

  update wallets
  set available_iqd = available_iqd - v_total,
      held_iqd = held_iqd + v_total
  where id = v_wallet.id;

  insert into orders (
    service_id, buyer_id, seller_id, status,
    base_price_iqd, extras_price_iqd, selected_extras, total_price_iqd,
    platform_fee_percent, platform_fee_iqd, seller_net_iqd,
    fx_iqd_per_usd, delivery_days, idempotency_key
  ) values (
    v_service.id, v_buyer_id, v_service.seller_id, 'awaiting_requirements',
    v_service.price_iqd, v_extras_price, v_selected_extras, v_total,
    v_settings.platform_fee_percent, v_fee, v_net,
    v_settings.iqd_per_usd, v_service.delivery_days + v_extra_days, v_idem
  ) returning * into v_order;

  insert into ledger_entries (
    wallet_id, order_id, entry_type,
    available_delta_iqd, held_delta_iqd,
    description, idempotency_key
  ) values (
    v_wallet.id, v_order.id, 'escrow_hold',
    -v_total, v_total,
    'حجز رصيد للطلب',
    'order_hold:' || v_order.id::text
  );

  return v_order;
end;
$$;

create or replace function submit_order_requirements(
  p_order_id uuid,
  p_requirements text
)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_order.status <> 'awaiting_requirements' then raise exception 'INVALID_STATE'; end if;
  if char_length(trim(coalesce(p_requirements, ''))) < 5 then
    raise exception 'REQUIREMENTS_TOO_SHORT';
  end if;

  update orders
  set status = 'in_progress',
      requirements = trim(p_requirements),
      due_at = now() + make_interval(days => v_order.delivery_days)
  where id = v_order.id
  returning * into v_order;

  insert into order_messages (order_id, sender_id, body, is_system)
  values (v_order.id, auth.uid(), 'تم إرسال متطلبات الطلب وبدأ عداد التسليم.', true);

  return v_order;
end;
$$;

create or replace function cancel_order_unstarted(p_order_id uuid)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_wallet wallets;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.buyer_id <> auth.uid() and not is_admin(auth.uid()) then
    raise exception 'FORBIDDEN';
  end if;
  if v_order.status <> 'awaiting_requirements' then
    raise exception 'INVALID_STATE';
  end if;

  select * into v_wallet from wallets where user_id = v_order.buyer_id for update;

  update wallets
  set available_iqd = available_iqd + v_order.total_price_iqd,
      held_iqd = held_iqd - v_order.total_price_iqd
  where id = v_wallet.id;

  update orders
  set status = 'cancelled',
      cancelled_at = now(),
      auto_release_at = null
  where id = v_order.id
  returning * into v_order;

  insert into ledger_entries (
    wallet_id, order_id, entry_type,
    available_delta_iqd, held_delta_iqd,
    description, idempotency_key
  ) values (
    v_wallet.id, v_order.id, 'escrow_refund',
    v_order.total_price_iqd, -v_order.total_price_iqd,
    'استرجاع كامل لطلب ملغى قبل البدء',
    'order_cancel_refund:' || v_order.id::text
  );

  return v_order;
end;
$$;

create or replace function deliver_order(p_order_id uuid, p_note text default '')
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_settings platform_settings;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.seller_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_order.status not in ('in_progress', 'revision') then
    raise exception 'INVALID_STATE';
  end if;

  select * into v_settings from platform_settings where id = 1;

  update orders
  set status = 'delivered',
      delivered_at = now(),
      auto_release_at = now() + make_interval(hours => v_settings.auto_release_hours)
  where id = v_order.id
  returning * into v_order;

  insert into order_messages (order_id, sender_id, body, is_system)
  values (
    v_order.id,
    auth.uid(),
    coalesce(nullif(trim(p_note), ''), 'تم تسليم الطلب. سيتم إكمال الطلب تلقائياً بعد 72 ساعة إذا لم يُطلب تعديل.'),
    true
  );

  return v_order;
end;
$$;

create or replace function request_revision(p_order_id uuid, p_note text)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_order.status <> 'delivered' then raise exception 'INVALID_STATE'; end if;

  update orders
  set status = 'revision',
      auto_release_at = null
  where id = v_order.id
  returning * into v_order;

  insert into order_messages (order_id, sender_id, body, is_system)
  values (v_order.id, auth.uid(), 'طلب تعديل: ' || coalesce(nullif(trim(p_note), ''), 'يرجى مراجعة التسليم.'), true);

  return v_order;
end;
$$;

-- Internal atomic release helper (also called by pg_cron and admin dispute resolution)
create or replace function _release_order_escrow_internal(
  p_order_id uuid,
  p_note text default 'اكتمال الطلب وتحرير الضمان'
)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_buyer_wallet_id uuid;
  v_seller_wallet_id uuid;
  v_platform_wallet_id uuid;
  v_lock_id uuid;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.status = 'completed' then
    return v_order;
  end if;
  if v_order.status not in ('delivered', 'disputed') then
    raise exception 'INVALID_STATE';
  end if;

  select id into v_buyer_wallet_id from wallets where user_id = v_order.buyer_id;
  select id into v_seller_wallet_id from wallets where user_id = v_order.seller_id;
  select id into v_platform_wallet_id from wallets where is_platform = true;

  -- Deadlock-safe lock ordering by ascending wallet UUID
  for v_lock_id in
    select id from wallets
    where id in (v_buyer_wallet_id, v_seller_wallet_id, v_platform_wallet_id)
    order by id asc
    for update
  loop
    null;
  end loop;

  update wallets
  set held_iqd = held_iqd - v_order.total_price_iqd
  where id = v_buyer_wallet_id;

  update wallets
  set available_iqd = available_iqd + v_order.seller_net_iqd
  where id = v_seller_wallet_id;

  update wallets
  set available_iqd = available_iqd + v_order.platform_fee_iqd
  where id = v_platform_wallet_id;

  update orders
  set status = 'completed',
      completed_at = now(),
      auto_release_at = null
  where id = v_order.id
  returning * into v_order;

  update profiles
  set completed_orders_count = completed_orders_count + 1
  where id = v_order.seller_id;

  update services
  set orders_count = orders_count + 1
  where id = v_order.service_id;

  insert into ledger_entries (
    wallet_id, order_id, entry_type, available_delta_iqd, held_delta_iqd, description, idempotency_key
  ) values
    (v_buyer_wallet_id, v_order.id, 'escrow_release_seller', 0, -v_order.total_price_iqd, p_note, 'release_buyer:' || v_order.id::text),
    (v_seller_wallet_id, v_order.id, 'escrow_release_seller', v_order.seller_net_iqd, 0, p_note, 'release_seller:' || v_order.id::text),
    (v_platform_wallet_id, v_order.id, 'escrow_release_fee', v_order.platform_fee_iqd, 0, 'عمولة المنصة', 'release_fee:' || v_order.id::text);

  return v_order;
end;
$$;

create or replace function release_order_escrow(p_order_id uuid)
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_is_admin boolean := is_admin(auth.uid());
begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if v_order.status = 'delivered' and v_order.buyer_id = auth.uid() then
    return _release_order_escrow_internal(p_order_id, 'تم قبول التسليم من المشتري');
  elsif v_order.status = 'disputed' and v_is_admin then
    update disputes
    set status = 'resolved_release', resolved_by = auth.uid(), resolved_at = now()
    where order_id = p_order_id and status = 'open';
    return _release_order_escrow_internal(p_order_id, 'حسم النزاع لصالح البائع');
  else
    raise exception 'FORBIDDEN_OR_INVALID_STATE';
  end if;
end;
$$;

create or replace function open_dispute(p_order_id uuid, p_reason text)
returns disputes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_dispute disputes;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if auth.uid() not in (v_order.buyer_id, v_order.seller_id) then
    raise exception 'FORBIDDEN';
  end if;
  if v_order.status not in ('in_progress', 'delivered', 'revision') then
    raise exception 'INVALID_STATE';
  end if;

  update orders
  set status = 'disputed',
      auto_release_at = null
  where id = v_order.id;

  insert into disputes (order_id, opened_by, reason)
  values (v_order.id, auth.uid(), trim(p_reason))
  returning * into v_dispute;

  return v_dispute;
end;
$$;

create or replace function refund_order_escrow(p_order_id uuid, p_note text default 'حسم النزاع واسترجاع المبلغ للمشتري')
returns orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_wallet wallets;
begin
  if not is_admin(auth.uid()) then raise exception 'FORBIDDEN'; end if;

  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.status <> 'disputed' then raise exception 'INVALID_STATE'; end if;

  select * into v_wallet from wallets where user_id = v_order.buyer_id for update;

  update wallets
  set available_iqd = available_iqd + v_order.total_price_iqd,
      held_iqd = held_iqd - v_order.total_price_iqd
  where id = v_wallet.id;

  update orders
  set status = 'cancelled',
      cancelled_at = now(),
      auto_release_at = null
  where id = v_order.id
  returning * into v_order;

  update disputes
  set status = 'resolved_refund', resolution_note = p_note, resolved_by = auth.uid(), resolved_at = now()
  where order_id = v_order.id and status = 'open';

  insert into ledger_entries (
    wallet_id, order_id, entry_type, available_delta_iqd, held_delta_iqd, description, idempotency_key
  ) values (
    v_wallet.id, v_order.id, 'escrow_refund',
    v_order.total_price_iqd, -v_order.total_price_iqd,
    p_note,
    'dispute_refund:' || v_order.id::text
  );

  return v_order;
end;
$$;

create or replace function request_withdrawal(
  p_method transfer_method,
  p_amount_iqd bigint,
  p_account_reference text,
  p_idempotency_key text
)
returns wallet_transfers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing wallet_transfers;
  v_settings platform_settings;
  v_wallet wallets;
  v_transfer wallet_transfers;
begin
  if v_uid is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_existing from wallet_transfers where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.user_id <> v_uid then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return v_existing;
  end if;

  select * into v_settings from platform_settings where id = 1;
  if p_amount_iqd < v_settings.min_transfer_iqd then
    raise exception 'BELOW_MIN_TRANSFER';
  end if;

  select * into v_wallet from wallets where user_id = v_uid for update;
  if not found then raise exception 'WALLET_NOT_FOUND'; end if;
  if v_wallet.available_iqd < p_amount_iqd then
    raise exception 'INSUFFICIENT_FUNDS';
  end if;

  update wallets
  set available_iqd = available_iqd - p_amount_iqd,
      held_iqd = held_iqd + p_amount_iqd
  where id = v_wallet.id;

  insert into wallet_transfers (
    user_id, wallet_id, transfer_type, method, amount_iqd, account_reference, idempotency_key
  ) values (
    v_uid, v_wallet.id, 'withdrawal', p_method, p_amount_iqd, trim(p_account_reference), p_idempotency_key
  ) returning * into v_transfer;

  insert into ledger_entries (
    wallet_id, transfer_id, entry_type, available_delta_iqd, held_delta_iqd, description, idempotency_key
  ) values (
    v_wallet.id, v_transfer.id, 'withdrawal_hold',
    -p_amount_iqd, p_amount_iqd,
    'حجز مبلغ السحب بانتظار المراجعة',
    'wd_hold:' || v_transfer.id::text
  );

  return v_transfer;
end;
$$;

create or replace function request_deposit(
  p_method transfer_method,
  p_amount_iqd bigint,
  p_account_reference text,
  p_receipt_r2_key text,
  p_idempotency_key text
)
returns wallet_transfers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing wallet_transfers;
  v_settings platform_settings;
  v_wallet wallets;
  v_transfer wallet_transfers;
begin
  if v_uid is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_existing from wallet_transfers where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.user_id <> v_uid then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return v_existing;
  end if;

  select * into v_settings from platform_settings where id = 1;
  if p_amount_iqd < v_settings.min_transfer_iqd then
    raise exception 'BELOW_MIN_TRANSFER';
  end if;

  select * into v_wallet from wallets where user_id = v_uid;
  if not found then raise exception 'WALLET_NOT_FOUND'; end if;

  insert into wallet_transfers (
    user_id, wallet_id, transfer_type, method, amount_iqd, account_reference, receipt_r2_key, idempotency_key
  ) values (
    v_uid, v_wallet.id, 'deposit', p_method, p_amount_iqd, trim(p_account_reference), p_receipt_r2_key, p_idempotency_key
  ) returning * into v_transfer;

  return v_transfer;
end;
$$;

create or replace function admin_review_transfer(
  p_transfer_id uuid,
  p_approve boolean,
  p_admin_note text default null
)
returns wallet_transfers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_transfer wallet_transfers;
  v_wallet wallets;
begin
  if not is_admin(auth.uid()) then raise exception 'FORBIDDEN'; end if;

  select * into v_transfer from wallet_transfers where id = p_transfer_id for update;
  if not found then raise exception 'TRANSFER_NOT_FOUND'; end if;
  if v_transfer.status <> 'pending' then
    return v_transfer;
  end if;

  select * into v_wallet from wallets where id = v_transfer.wallet_id for update;

  if v_transfer.transfer_type = 'deposit' then
    if p_approve then
      update wallets set available_iqd = available_iqd + v_transfer.amount_iqd where id = v_wallet.id;
      insert into ledger_entries (
        wallet_id, transfer_id, entry_type, available_delta_iqd, held_delta_iqd, description, idempotency_key
      ) values (
        v_wallet.id, v_transfer.id, 'deposit_credit', v_transfer.amount_iqd, 0,
        'إيداع معتمد عبر ' || v_transfer.method::text,
        'dep_approve:' || v_transfer.id::text
      );
    end if;
  else
    -- withdrawal
    if p_approve then
      update wallets set held_iqd = held_iqd - v_transfer.amount_iqd where id = v_wallet.id;
      insert into ledger_entries (
        wallet_id, transfer_id, entry_type, available_delta_iqd, held_delta_iqd, description, idempotency_key
      ) values (
        v_wallet.id, v_transfer.id, 'withdrawal_finalize', 0, -v_transfer.amount_iqd,
        'تم تحويل مبلغ السحب عبر ' || v_transfer.method::text,
        'wd_approve:' || v_transfer.id::text
      );
    else
      update wallets
      set available_iqd = available_iqd + v_transfer.amount_iqd,
          held_iqd = held_iqd - v_transfer.amount_iqd
      where id = v_wallet.id;
      insert into ledger_entries (
        wallet_id, transfer_id, entry_type, available_delta_iqd, held_delta_iqd, description, idempotency_key
      ) values (
        v_wallet.id, v_transfer.id, 'withdrawal_refund', v_transfer.amount_iqd, -v_transfer.amount_iqd,
        'إرجاع مبلغ سحب مرفوض',
        'wd_reject:' || v_transfer.id::text
      );
    end if;
  end if;

  update wallet_transfers
  set status = case when p_approve then 'approved'::transfer_status else 'rejected'::transfer_status end,
      admin_note = p_admin_note,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = v_transfer.id
  returning * into v_transfer;

  return v_transfer;
end;
$$;

create or replace function submit_review(
  p_order_id uuid,
  p_quality smallint,
  p_communication smallint,
  p_ontime smallint,
  p_comment text default ''
)
returns reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order orders;
  v_review reviews;
begin
  select * into v_order from orders where id = p_order_id;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.buyer_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_order.status <> 'completed' then raise exception 'ORDER_NOT_COMPLETED'; end if;

  insert into reviews (
    order_id, service_id, buyer_id, seller_id,
    quality_score, communication_score, ontime_score, comment
  ) values (
    v_order.id, v_order.service_id, v_order.buyer_id, v_order.seller_id,
    p_quality, p_communication, p_ontime, coalesce(trim(p_comment), '')
  ) returning * into v_review;

  -- Recompute seller rating aggregate
  update profiles p
  set rating_avg = sub.avg_rating,
      rating_count = sub.cnt
  from (
    select coalesce(round(avg(rating_avg), 2), 0) as avg_rating, count(*)::integer as cnt
    from reviews
    where seller_id = v_order.seller_id
  ) sub
  where p.id = v_order.seller_id;

  -- Recompute service rating aggregate
  update services s
  set rating_avg = sub.avg_rating,
      rating_count = sub.cnt
  from (
    select coalesce(round(avg(rating_avg), 2), 0) as avg_rating, count(*)::integer as cnt
    from reviews
    where service_id = v_order.service_id
  ) sub
  where s.id = v_order.service_id;

  return v_review;
end;
$$;

create or replace function reply_to_review(p_review_id uuid, p_reply text)
returns reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_review reviews;
begin
  select * into v_review from reviews where id = p_review_id for update;
  if not found then raise exception 'REVIEW_NOT_FOUND'; end if;
  if v_review.seller_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;

  update reviews
  set seller_reply = trim(p_reply),
      seller_replied_at = now()
  where id = v_review.id
  returning * into v_review;

  return v_review;
end;
$$;

-- pg_cron batch job: auto-release delivered orders older than 72h
create or replace function auto_release_due_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec record;
  v_count integer := 0;
begin
  for v_rec in
    select id
    from orders
    where status = 'delivered'
      and auto_release_at is not null
      and auto_release_at <= now()
    order by auto_release_at asc
    limit 50
    for update skip locked
  loop
    perform _release_order_escrow_internal(v_rec.id, 'إكمال تلقائي بعد مرور 72 ساعة من التسليم');
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
