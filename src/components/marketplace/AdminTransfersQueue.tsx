"use client";

import { useState } from "react";
import { Check, FileText, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  TRANSFER_METHOD_LABELS,
  TRANSFER_STATUS_LABELS,
  type WalletTransfer,
} from "@/lib/wallet";
import { useCurrency } from "./CurrencyProvider";

export function AdminTransfersQueue({
  initialTransfers,
  isPreview,
}: {
  initialTransfers: WalletTransfer[];
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [transfers, setTransfers] = useState(initialTransfers);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const review = async (transferId: string, approve: boolean) => {
    setFeedback(null);

    if (isPreview) {
      setTransfers((prev) =>
        prev.map((item) =>
          item.id === transferId
            ? {
                ...item,
                status: approve ? "approved" : "rejected",
                admin_note: notes[transferId] || null,
              }
            : item
        )
      );
      setFeedback("تم تحديث الحالة محلياً (وضع المعاينة).");
      return;
    }

    setBusyId(transferId);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("admin_review_transfer", {
        p_transfer_id: transferId,
        p_approve: approve,
        p_admin_note: notes[transferId]?.trim() || null,
      });

      if (error) {
        setFeedback(`خطأ: ${error.message}`);
        return;
      }

      if (data) {
        setTransfers((prev) =>
          prev.map((item) =>
            item.id === transferId
              ? { ...item, ...(data as Partial<WalletTransfer>) }
              : item
          )
        );
      }
      setFeedback(approve ? "تم اعتماد الطلب وتحديث الرصيد." : "تم رفض الطلب.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white">
          طابور مراجعة الإيداعات والسحوبات
        </h2>
        <span className="text-xs text-[#a1a1a1]">
          المعلّقة: {transfers.filter((t) => t.status === "pending").length}
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className="mb-4 rounded-2xl border border-[#ec6b2f]/30 bg-[#ec6b2f]/10 px-4 py-2.5 text-sm text-[#fdba74]"
        >
          {feedback}
        </div>
      )}

      {transfers.length === 0 ? (
        <p className="py-10 text-center text-sm text-[#a1a1a1]">
          لا توجد طلبات تحويل بانتظار المراجعة.
        </p>
      ) : (
        <div className="divide-y divide-white/[0.08]">
          {transfers.map((tr) => (
            <div key={tr.id} className="space-y-3 py-5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">
                      {tr.transfer_type === "deposit" ? "طلب إيداع" : "طلب سحب"}
                    </span>
                    <span className="text-xs text-[#ec6b2f]">
                      {TRANSFER_METHOD_LABELS[tr.method]}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-[#d4d4d4]">
                      {TRANSFER_STATUS_LABELS[tr.status]}
                    </span>
                  </div>
                  <p className="text-xs text-[#a1a1a1]">
                    المستخدم: {tr.user?.full_name || tr.user_id.slice(0, 8)} •
                    المرجع: <span dir="ltr">{tr.account_reference}</span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {tr.receipt_r2_key && !isPreview && (
                    <a
                      href={`/api/wallet/receipt/${tr.id}`}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white hover:bg-white/10"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                      تحميل الإيصال
                    </a>
                  )}
                  <span className="text-base font-black tabular-nums text-white">
                    {format(tr.amount_iqd)}
                  </span>
                </div>
              </div>

              {tr.status === "pending" && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={notes[tr.id] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [tr.id]: e.target.value }))
                    }
                    placeholder="ملاحظة اختيارية للإدارة..."
                    className="h-10 flex-1 rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === tr.id}
                      onClick={() => review(tr.id, true)}
                      className="brand-pill inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-bold disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      اعتماد
                    </button>
                    <button
                      type="button"
                      disabled={busyId === tr.id}
                      onClick={() => review(tr.id, false)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-5 text-xs font-bold text-red-300 transition hover:bg-red-500/20 disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      رفض
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
