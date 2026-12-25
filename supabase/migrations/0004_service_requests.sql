-- 0004_service_requests.sql
-- Buyer "Request a Service" board (طلبات الخدمات) + Seller Offers

create type request_status as enum ('open', 'closed');

create table service_requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles (id) on delete cascade,
  category_id integer not null references categories (id) on delete restrict,
  title text not null check (char_length(title) between 8 and 140),
  description text not null check (char_length(description) >= 20),
  budget_iqd bigint not null check (budget_iqd >= 5000),
  delivery_days smallint not null check (delivery_days between 1 and 90),
  governorate text not null default 'بغداد',
  status request_status not null default 'open',
  offers_count integer not null default 0 check (offers_count >= 0),
  created_at timestamptz not null default now()
);

create index service_requests_open_idx on service_requests (status, category_id, created_at desc);

create table service_request_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references service_requests (id) on delete cascade,
  seller_id uuid not null references profiles (id) on delete cascade,
  price_iqd bigint not null check (price_iqd >= 5000),
  delivery_days smallint not null check (delivery_days between 1 and 90),
  message text not null check (char_length(message) between 10 and 1500),
  created_at timestamptz not null default now(),
  unique (request_id, seller_id)
);

create index service_request_offers_req_idx on service_request_offers (request_id, created_at asc);

create or replace function bump_request_offers_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update service_requests set offers_count = offers_count + 1 where id = new.request_id;
  elsif tg_op = 'DELETE' then
    update service_requests set offers_count = greatest(offers_count - 1, 0) where id = old.request_id;
  end if;
  return null;
end;
$$;

create trigger service_request_offers_count_trg
  after insert or delete on service_request_offers
  for each row execute function bump_request_offers_count();

-- RLS
alter table service_requests enable row level security;
alter table service_request_offers enable row level security;

create policy "requests_read_open_or_owner" on service_requests for select
  using (status = 'open' or buyer_id = auth.uid() or is_admin(auth.uid()));

create policy "requests_insert_buyer" on service_requests for insert
  with check (buyer_id = auth.uid() and status = 'open');

create policy "requests_update_buyer" on service_requests for update
  using (buyer_id = auth.uid() or is_admin(auth.uid()))
  with check (buyer_id = auth.uid() or is_admin(auth.uid()));

create policy "offers_read_parties" on service_request_offers for select
  using (
    seller_id = auth.uid()
    or is_admin(auth.uid())
    or exists (
      select 1 from service_requests r
      where r.id = service_request_offers.request_id and r.buyer_id = auth.uid()
    )
  );

create policy "offers_insert_seller" on service_request_offers for insert
  with check (
    seller_id = auth.uid()
    and exists (
      select 1 from service_requests r
      where r.id = service_request_offers.request_id
        and r.status = 'open'
        and r.buyer_id <> auth.uid()
    )
  );
