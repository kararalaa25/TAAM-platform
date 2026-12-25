export interface WalletSummary {
  id: string;
  available_iqd: number;
  held_iqd: number;
}

export interface LedgerEntry {
  id: string;
  entry_type: string;
  available_delta_iqd: number;
  held_delta_iqd: number;
  description: string;
  created_at: string;
}

export interface WalletTransfer {
  id: string;
  user_id: string;
  transfer_type: "deposit" | "withdrawal";
  method: "zaincash" | "qicard";
  amount_iqd: number;
  account_reference: string;
  receipt_r2_key: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  user?: {
    full_name: string;
    phone: string | null;
  };
}

export const TRANSFER_METHOD_LABELS: Record<string, string> = {
  zaincash: "زين كاش (ZainCash)",
  qicard: "كي كارد (QiCard)",
};

export const TRANSFER_STATUS_LABELS: Record<string, string> = {
  pending: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
};

export const LEDGER_TYPE_LABELS: Record<string, string> = {
  deposit_credit: "إيداع معتمد",
  withdrawal_hold: "حجز سحب",
  withdrawal_finalize: "إتمام سحب",
  withdrawal_refund: "إرجاع سحب مرفوض",
  escrow_hold: "حجز طلب (ضمان)",
  escrow_release_seller: "تحرير ضمان",
  escrow_release_fee: "عمولة المنصة",
  escrow_refund: "استرجاع طلب",
};

export const RECEIPT_ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

// shortcut: preview-only wallet records shown when Supabase env vars are absent.
export const PREVIEW_WALLET: WalletSummary = {
  id: "preview-wallet",
  available_iqd: 85000,
  held_iqd: 25000,
};

export const PREVIEW_TRANSFERS: WalletTransfer[] = [
  {
    id: "tr-preview-1",
    user_id: "user-preview-1",
    transfer_type: "deposit",
    method: "zaincash",
    amount_iqd: 50000,
    account_reference: "07701234567",
    receipt_r2_key: "receipts/preview/sample.png",
    status: "pending",
    admin_note: null,
    created_at: "2026-12-25T10:15:00Z",
    user: { full_name: "علي الركابي", phone: "+9647701234567" },
  },
  {
    id: "tr-preview-2",
    user_id: "user-preview-2",
    transfer_type: "withdrawal",
    method: "qicard",
    amount_iqd: 35000,
    account_reference: "6278001122334455",
    receipt_r2_key: null,
    status: "pending",
    admin_note: null,
    created_at: "2026-12-25T09:00:00Z",
    user: { full_name: "زينب العبيدي", phone: "+9647801234567" },
  },
];

export const PREVIEW_LEDGER: LedgerEntry[] = [
  {
    id: "led-1",
    entry_type: "deposit_credit",
    available_delta_iqd: 110000,
    held_delta_iqd: 0,
    description: "إيداع معتمد عبر زين كاش",
    created_at: "2026-12-20T14:20:00Z",
  },
  {
    id: "led-2",
    entry_type: "escrow_hold",
    available_delta_iqd: -25000,
    held_delta_iqd: 25000,
    description: "حجز رصيد لطلب تصميم شعار",
    created_at: "2026-12-22T11:05:00Z",
  },
];
