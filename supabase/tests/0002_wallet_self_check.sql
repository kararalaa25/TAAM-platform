-- 0002_wallet_self_check.sql
-- Run inside a transaction on a Supabase/Postgres test database with 0001–0003 applied.
-- Verifies Slice 2 wallet invariants: idempotency, min transfer, no negative balance,
-- withdrawal refund integrity, and append-only ledger protection.

begin;

do $$
declare
  v_user_id uuid := gen_random_uuid();
  v_admin_id uuid := gen_random_uuid();
  v_dep1 wallet_transfers;
  v_dep2 wallet_transfers;
  v_wd1 wallet_transfers;
  v_wd2 wallet_transfers;
  v_wallet wallets;
  v_err text;
begin
  -- Seed minimal auth users (triggers create profiles + wallets)
  insert into auth.users (id, email) values (v_user_id, 'buyer_test@tamm.iq');
  insert into auth.users (id, email) values (v_admin_id, 'admin_test@tamm.iq');
  update profiles set role = 'admin' where id = v_admin_id;

  -- Act as normal user
  perform set_config('request.jwt.claim.sub', v_user_id::text, true);
  perform set_config('role', 'authenticated', true);

  -- 1. Deposit below 10,000 IQD must fail
  begin
    perform request_deposit('zaincash', 5000, '07701234567', 'receipts/t1.png', 'idem-too-low');
    raise exception 'FAIL: deposit below 10000 should have been rejected';
  exception when others then
    v_err := sqlerrm;
    assert v_err like '%BELOW_MIN_TRANSFER%', 'Unexpected error: ' || v_err;
  end;

  -- 2. Double-submit deposit with same idempotency_key returns same row
  select * into v_dep1 from request_deposit('zaincash', 50000, '07701234567', 'receipts/t2.png', 'idem-dep-1');
  select * into v_dep2 from request_deposit('zaincash', 50000, '07701234567', 'receipts/t2.png', 'idem-dep-1');
  assert v_dep1.id = v_dep2.id, 'FAIL: duplicate deposit idempotency_key created second row';

  -- 3. Admin approves deposit twice -> balance must still be exactly 50,000
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform admin_review_transfer(v_dep1.id, true, 'ok');
  perform admin_review_transfer(v_dep1.id, true, 'duplicate');
  select * into v_wallet from wallets where user_id = v_user_id;
  assert v_wallet.available_iqd = 50000 and v_wallet.held_iqd = 0,
    'FAIL: deposit double-credited, available=' || v_wallet.available_iqd;

  -- 4. User requests withdrawal of 30,000 twice with same idempotency_key
  perform set_config('request.jwt.claim.sub', v_user_id::text, true);
  select * into v_wd1 from request_withdrawal('qicard', 30000, '627800112233', 'idem-wd-1');
  select * into v_wd2 from request_withdrawal('qicard', 30000, '627800112233', 'idem-wd-1');
  assert v_wd1.id = v_wd2.id, 'FAIL: duplicate withdrawal idempotency_key created second row';

  select * into v_wallet from wallets where user_id = v_user_id;
  assert v_wallet.available_iqd = 20000 and v_wallet.held_iqd = 30000,
    'FAIL: withdrawal hold mismatch';

  -- 5. Withdrawal exceeding available (25,000 > 20,000) must fail
  begin
    perform request_withdrawal('qicard', 25000, '627800112233', 'idem-wd-over');
    raise exception 'FAIL: overdraft withdrawal should have been rejected';
  exception when others then
    v_err := sqlerrm;
    assert v_err like '%INSUFFICIENT_FUNDS%', 'Unexpected error: ' || v_err;
  end;

  -- 6. Admin rejects withdrawal -> restores full 50,000 available, 0 held
  perform set_config('request.jwt.claim.sub', v_admin_id::text, true);
  perform admin_review_transfer(v_wd1.id, false, 'invalid card');
  select * into v_wallet from wallets where user_id = v_user_id;
  assert v_wallet.available_iqd = 50000 and v_wallet.held_iqd = 0,
    'FAIL: rejected withdrawal did not restore balance';

  -- 7. Ledger entries must be append-only
  perform set_config('role', 'postgres', true);
  begin
    update ledger_entries set description = 'tampered' where wallet_id = v_wallet.id;
    raise exception 'FAIL: ledger_entries update should be blocked';
  exception when others then
    assert sqlerrm like '%append-only%', 'Unexpected ledger error: ' || sqlerrm;
  end;

  raise notice 'ALL SLICE 2 WALLET SELF-CHECKS PASSED';
end;
$$;

rollback;
