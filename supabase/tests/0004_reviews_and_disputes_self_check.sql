-- 0004_reviews_and_disputes_self_check.sql
-- Verifies Slice 4 invariants: review blocked before completed, accurate rating_avg
-- rollup, and admin dispute refund restoring exact buyer balance.

begin;

do $$
declare
  v_buyer uuid := gen_random_uuid();
  v_seller uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_cat_id integer;
  v_service_id uuid;
  v_order orders;
  v_review reviews;
  v_seller_prof profiles;
  v_buyer_wallet wallets;
begin
  insert into auth.users (id, email) values (v_buyer, 'buyer4@tamm.iq');
  insert into auth.users (id, email) values (v_seller, 'seller4@tamm.iq');
  insert into auth.users (id, email) values (v_admin, 'admin4@tamm.iq');
  update profiles set role = 'admin' where id = v_admin;
  update wallets set available_iqd = 100000 where user_id = v_buyer;

  select id into v_cat_id from categories limit 1;
  insert into services (
    seller_id, category_id, title, description, price_iqd, delivery_days, status
  ) values (
    v_seller,
    v_cat_id,
    'خدمة اختبار التقييمات والنزاعات',
    'وصف خدمة طويل بما يكفي لتجاوز الحد الأدنى البالغ ثلاثين حرفاً في قاعدة البيانات.',
    30000,
    2,
    'active'
  ) returning id into v_service_id;

  -- Create order and advance to in_progress
  perform set_config('request.jwt.claim.sub', v_buyer::text, true);
  perform set_config('role', 'authenticated', true);
  select * into v_order from create_order_with_escrow(v_service_id, '[]'::jsonb, 'idem-rev-1');

  -- Review must fail before completed
  begin
    perform submit_review(v_order.id, 5::smallint, 5::smallint, 5::smallint, 'early');
    raise exception 'FAIL: review should be blocked before completed';
  exception when others then
    assert sqlerrm like '%ORDER_NOT_COMPLETED%', 'Unexpected error: ' || sqlerrm;
  end;

  select * into v_order from submit_order_requirements(v_order.id, 'تفاصيل المشروع لاختبار التقييم.');
  perform set_config('request.jwt.claim.sub', v_seller::text, true);
  select * into v_order from deliver_order(v_order.id, 'تم التسليم');

  perform set_config('request.jwt.claim.sub', v_buyer::text, true);
  select * into v_order from release_order_escrow(v_order.id);
  select * into v_review from submit_review(v_order.id, 5::smallint, 4::smallint, 3::smallint, 'جيد جداً');

  select * into v_seller_prof from profiles where id = v_seller;
  assert v_seller_prof.rating_avg = 4.00 and v_seller_prof.rating_count = 1,
    'FAIL: seller rating_avg rollup mismatch: ' || v_seller_prof.rating_avg;

  -- Second order: open dispute and admin refund restores buyer balance
  select * into v_order from create_order_with_escrow(v_service_id, '[]'::jsonb, 'idem-dsp-1');
  select * into v_order from submit_order_requirements(v_order.id, 'متطلبات الطلب الثاني للنزاع.');
  perform open_dispute(v_order.id, 'العمل غير مطابق للاتفاق المذكور في الوصف.');

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform refund_order_escrow(v_order.id, 'استرجاع للمشتري');

  select * into v_buyer_wallet from wallets where user_id = v_buyer;
  assert v_buyer_wallet.available_iqd = 70000 and v_buyer_wallet.held_iqd = 0,
    'FAIL: dispute refund balance mismatch: ' || v_buyer_wallet.available_iqd;

  raise notice 'ALL SLICE 4 REVIEW & DISPUTE SELF-CHECKS PASSED';
end;
$$;

rollback;
