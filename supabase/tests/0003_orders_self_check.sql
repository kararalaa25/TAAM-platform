-- 0003_orders_self_check.sql
-- Run inside a transaction on a Supabase/Postgres test database with 0001–0003 applied.
-- Verifies Slice 3 invariants: contact-leak guard (Arabic-Indic digits + wa.me),
-- invalid state transitions, exact 15% seller fee escrow release, and 72h auto_release_due_orders().

begin;

do $$
declare
  v_buyer uuid := gen_random_uuid();
  v_seller uuid := gen_random_uuid();
  v_cat_id integer;
  v_service_id uuid;
  v_order orders;
  v_buyer_wallet wallets;
  v_seller_wallet wallets;
  v_platform_wallet wallets;
  v_released_count integer;
  v_err text;
begin
  insert into auth.users (id, email) values (v_buyer, 'buyer3@tamm.iq');
  insert into auth.users (id, email) values (v_seller, 'seller3@tamm.iq');

  -- Fund buyer with 100,000 IQD
  update wallets set available_iqd = 100000 where user_id = v_buyer;

  select id into v_cat_id from categories limit 1;

  insert into services (
    seller_id, category_id, title, description, price_iqd, delivery_days, status, extras
  ) values (
    v_seller,
    v_cat_id,
    'تصميم شعار احترافي للاختبار الداخلي',
    'وصف خدمة طويل بما يكفي لتجاوز الحد الأدنى البالغ ثلاثين حرفاً في قاعدة البيانات.',
    40000,
    3,
    'active',
    '[{"id":"e1","title":"ملفات مفتوحة","price_iqd":10000,"extra_days":1}]'::jsonb
  ) returning id into v_service_id;

  -- Buyer creates order with extra (total = 50,000, 15% fee = 7,500, seller net = 42,500)
  perform set_config('request.jwt.claim.sub', v_buyer::text, true);
  perform set_config('role', 'authenticated', true);
  select * into v_order from create_order_with_escrow(v_service_id, '["e1"]'::jsonb, 'idem-order-3');

  assert v_order.total_price_iqd = 50000, 'FAIL: total mismatch';
  assert v_order.platform_fee_iqd = 7500, 'FAIL: 15% fee mismatch';
  assert v_order.seller_net_iqd = 42500, 'FAIL: seller net mismatch';
  assert v_order.status = 'awaiting_requirements', 'FAIL: wrong initial status';

  -- Contact-leak guard must block Arabic-Indic Iraqi phone number while awaiting_requirements
  begin
    insert into order_messages (order_id, sender_id, body, is_system)
    values (v_order.id, v_buyer, 'راسلني على ٠٧٧٠١٢٣٤٥٦٧', false);
    raise exception 'FAIL: Arabic-Indic phone leak should have been blocked';
  exception when others then
    v_err := sqlerrm;
    assert v_err like '%CONTACT_LEAK_BLOCKED%', 'Unexpected error: ' || v_err;
  end;

  -- Contact-leak guard must block wa.me links
  begin
    insert into order_messages (order_id, sender_id, body, is_system)
    values (v_order.id, v_buyer, 'تواصل عبر wa.me/9647701234567', false);
    raise exception 'FAIL: wa.me link should have been blocked';
  exception when others then
    v_err := sqlerrm;
    assert v_err like '%CONTACT_LEAK_BLOCKED%', 'Unexpected error: ' || v_err;
  end;

  -- Invalid transition: seller cannot deliver while awaiting_requirements
  perform set_config('request.jwt.claim.sub', v_seller::text, true);
  begin
    perform deliver_order(v_order.id, 'early');
    raise exception 'FAIL: deliver_order should fail before in_progress';
  exception when others then
    assert sqlerrm like '%INVALID_STATE%', 'Unexpected error: ' || sqlerrm;
  end;

  -- Buyer submits requirements -> seller delivers -> simulate 72h elapsed -> auto_release_due_orders()
  perform set_config('request.jwt.claim.sub', v_buyer::text, true);
  select * into v_order from submit_order_requirements(v_order.id, 'أحتاج شعار حديث باللون البرتقالي والأسود.');
  assert v_order.status = 'in_progress', 'FAIL: status should be in_progress';

  perform set_config('request.jwt.claim.sub', v_seller::text, true);
  select * into v_order from deliver_order(v_order.id, 'تم تسليم الشعار.');
  assert v_order.status = 'delivered' and v_order.auto_release_at is not null, 'FAIL: deliver failed';

  perform set_config('role', 'postgres', true);
  update orders set auto_release_at = now() - interval '1 minute' where id = v_order.id;

  select auto_release_due_orders() into v_released_count;
  assert v_released_count >= 1, 'FAIL: auto_release_due_orders did not process due order';

  select * into v_order from orders where id = v_order.id;
  assert v_order.status = 'completed', 'FAIL: order not completed after auto-release';

  select * into v_buyer_wallet from wallets where user_id = v_buyer;
  select * into v_seller_wallet from wallets where user_id = v_seller;
  select * into v_platform_wallet from wallets where is_platform = true;

  assert v_buyer_wallet.available_iqd = 50000 and v_buyer_wallet.held_iqd = 0, 'FAIL: buyer wallet mismatch';
  assert v_seller_wallet.available_iqd = 42500, 'FAIL: seller wallet mismatch';
  assert v_platform_wallet.available_iqd >= 7500, 'FAIL: platform fee wallet mismatch';

  raise notice 'ALL SLICE 3 ORDER & ESCROW SELF-CHECKS PASSED';
end;
$$;

rollback;
