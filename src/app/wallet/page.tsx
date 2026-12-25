import { WalletPanel } from "@/components/marketplace/WalletPanel";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  PREVIEW_LEDGER,
  PREVIEW_TRANSFERS,
  PREVIEW_WALLET,
  type LedgerEntry,
  type WalletSummary,
  type WalletTransfer,
} from "@/lib/wallet";

export default async function WalletPage() {
  let wallet: WalletSummary = PREVIEW_WALLET;
  let transfers: WalletTransfer[] = PREVIEW_TRANSFERS;
  let ledger: LedgerEntry[] = PREVIEW_LEDGER;
  let isPreview = true;

  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      isPreview = false;
      const [walletRes, transfersRes, ledgerRes] = await Promise.all([
        supabase
          .from("wallets")
          .select("id, available_iqd, held_iqd")
          .eq("user_id", user.id)
          .single(),
        supabase
          .from("wallet_transfers")
          .select(
            "id, user_id, transfer_type, method, amount_iqd, account_reference, receipt_r2_key, status, admin_note, created_at"
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("ledger_entries")
          .select(
            "id, entry_type, available_delta_iqd, held_delta_iqd, description, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      wallet = (walletRes.data as WalletSummary) ?? {
        id: "",
        available_iqd: 0,
        held_iqd: 0,
      };
      transfers = (transfersRes.data as WalletTransfer[]) ?? [];
      ledger = (ledgerRes.data as LedgerEntry[]) ?? [];
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 sm:px-8">
      <div className="mb-8">
        <span className="inline-flex items-center rounded-full bg-[#ec6b2f]/10 px-3 py-1 text-xs font-semibold text-[#ec6b2f] ring-1 ring-[#ec6b2f]/20">
          المحفظة
        </span>
        <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
          المحفظة والمدفوعات المحلية
        </h1>
        <p className="mt-1.5 text-sm text-[#a1a1a1]">
          إدارة رصيدك، الإيداع والسحب عبر زين كاش وكي كارد، ومتابعة سجل الحركات
          المالية{isPreview ? " (وضع المعاينة المحلية)" : ""}.
        </p>
      </div>

      <WalletPanel
        initialWallet={wallet}
        initialTransfers={transfers}
        initialLedger={ledger}
        isPreview={isPreview}
      />
    </div>
  );
}
