-- 0002_rls_and_grants.sql
-- Strict Row-Level Security + least-privilege RPC grants

alter table platform_settings enable row level security;
alter table profiles enable row level security;
alter table wallets enable row level security;
alter table categories enable row level security;
alter table services enable row level security;
alter table orders enable row level security;
alter table order_deliverables enable row level security;
alter table order_messages enable row level security;
alter table disputes enable row level security;
alter table reviews enable row level security;
alter table ledger_entries enable row level security;
alter table wallet_transfers enable row level security;

-- platform_settings: readable by everyone; admin updates only
create policy "settings_read_all" on platform_settings for select using (true);
create policy "settings_admin_update" on platform_settings for update using (is_admin(auth.uid()));

-- categories: public read
create policy "categories_read_all" on categories for select using (is_active = true or is_admin(auth.uid()));
create policy "categories_admin_all" on categories for all using (is_admin(auth.uid()));

-- profiles: public read; owner updates safe fields only (role/is_kyc_verified guarded by trigger)
create policy "profiles_read_all" on profiles for select using (true);
create policy "profiles_update_own" on profiles for update
  using (id = auth.uid() or is_admin(auth.uid()))
  with check (id = auth.uid() or is_admin(auth.uid()));

create or replace function guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin(auth.uid()) and current_user not in ('postgres', 'service_role') then
    if new.role <> old.role or new.is_kyc_verified <> old.is_kyc_verified then
      raise exception 'FORBIDDEN_PRIVILEGED_COLUMN';
    end if;
    if new.rating_avg <> old.rating_avg
       or new.rating_count <> old.rating_count
       or new.completed_orders_count <> old.completed_orders_count then
      raise exception 'FORBIDDEN_AGGREGATE_COLUMN';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_privileged
  before update on profiles
  for each row execute function guard_profile_privileged_columns();

-- services: public reads active; seller manages own (cannot self-approve to active)
create policy "services_read_active_or_owner" on services for select
  using (status = 'active' or seller_id = auth.uid() or is_admin(auth.uid()));

create policy "services_insert_seller" on services for insert
  with check (seller_id = auth.uid() and status in ('draft', 'pending_review'));

create policy "services_update_seller_or_admin" on services for update
  using (seller_id = auth.uid() or is_admin(auth.uid()))
  with check (
    is_admin(auth.uid())
    or (seller_id = auth.uid() and status in ('draft', 'pending_review', 'paused'))
  );

create policy "services_delete_seller_or_admin" on services for delete
  using (is_admin(auth.uid()) or (seller_id = auth.uid() and status = 'draft'));

-- wallets: read own only (zero direct client mutations)
create policy "wallets_read_own_or_admin" on wallets for select
  using (user_id = auth.uid() or is_admin(auth.uid()));

-- ledger_entries: read own only (append-only via SECURITY DEFINER RPCs)
create policy "ledger_read_own_or_admin" on ledger_entries for select
  using (
    is_admin(auth.uid())
    or exists (select 1 from wallets w where w.id = ledger_entries.wallet_id and w.user_id = auth.uid())
  );

-- wallet_transfers: read own only (mutations via RPCs)
create policy "transfers_read_own_or_admin" on wallet_transfers for select
  using (user_id = auth.uid() or is_admin(auth.uid()));

-- orders: buyer, seller, admin read only (mutations via RPCs)
create policy "orders_read_parties_or_admin" on orders for select
  using (buyer_id = auth.uid() or seller_id = auth.uid() or is_admin(auth.uid()));

-- order_deliverables: parties + admin read; seller inserts via server route
create policy "deliverables_read_parties_or_admin" on order_deliverables for select
  using (
    is_admin(auth.uid())
    or exists (
      select 1 from orders o
      where o.id = order_deliverables.order_id
        and auth.uid() in (o.buyer_id, o.seller_id)
    )
  );

create policy "deliverables_insert_seller" on order_deliverables for insert
  with check (
    uploaded_by = auth.uid()
    and exists (
      select 1 from orders o
      where o.id = order_deliverables.order_id
        and o.seller_id = auth.uid()
        and o.status in ('in_progress', 'revision')
    )
  );

-- order_messages: parties + admin read/insert (contact-leak trigger runs before insert)
create policy "messages_read_parties_or_admin" on order_messages for select
  using (
    is_admin(auth.uid())
    or exists (
      select 1 from orders o
      where o.id = order_messages.order_id
        and auth.uid() in (o.buyer_id, o.seller_id)
    )
  );

create policy "messages_insert_parties" on order_messages for insert
  with check (
    sender_id = auth.uid()
    and is_system = false
    and exists (
      select 1 from orders o
      where o.id = order_messages.order_id
        and auth.uid() in (o.buyer_id, o.seller_id)
    )
  );

-- disputes: parties + admin read
create policy "disputes_read_parties_or_admin" on disputes for select
  using (
    is_admin(auth.uid())
    or exists (
      select 1 from orders o
      where o.id = disputes.order_id
        and auth.uid() in (o.buyer_id, o.seller_id)
    )
  );

-- reviews: public read (mutations via RPCs)
create policy "reviews_read_all" on reviews for select using (true);

-- ============================================================================
-- FUNCTION EXECUTE PRIVILEGES
-- ============================================================================
revoke execute on function _release_order_escrow_internal(uuid, text) from public, anon, authenticated;
revoke execute on function auto_release_due_orders() from public, anon, authenticated;

grant execute on function create_order_with_escrow(uuid, jsonb, text) to authenticated;
grant execute on function submit_order_requirements(uuid, text) to authenticated;
grant execute on function cancel_order_unstarted(uuid) to authenticated;
grant execute on function deliver_order(uuid, text) to authenticated;
grant execute on function request_revision(uuid, text) to authenticated;
grant execute on function release_order_escrow(uuid) to authenticated;
grant execute on function open_dispute(uuid, text) to authenticated;
grant execute on function refund_order_escrow(uuid, text) to authenticated;
grant execute on function request_withdrawal(transfer_method, bigint, text, text) to authenticated;
grant execute on function request_deposit(transfer_method, bigint, text, text, text) to authenticated;
grant execute on function admin_review_transfer(uuid, boolean, text) to authenticated;
grant execute on function submit_review(uuid, smallint, smallint, smallint, text) to authenticated;
grant execute on function reply_to_review(uuid, text) to authenticated;

-- Enable pg_cron schedule when extension is available on Supabase:
-- select cron.schedule('auto-release-due-orders', '*/15 * * * *', $$select public.auto_release_due_orders();$$);
