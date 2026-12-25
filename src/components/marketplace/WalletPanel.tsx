"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  FileText,
  Lock,
  Upload,
  Wallet,
} from "lucide-react";
import { MIN_TRANSFER_IQD } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import {
  LEDGER_TYPE_LABELS,
  TRANSFER_METHOD_LABELS,
  TRANSFER_STATUS_LABELS,
  type LedgerEntry,
  type WalletSummary,
  type WalletTransfer,
} from "@/lib/wallet";
import { useCurrency } from "./CurrencyProvider";

function StatusBadge({ status }: { status: WalletTransfer["status"] }) {
  const styles =
    status === "approved"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : status === "rejected"
        ? "border-red-500/30 bg-red-500/10 text-red-300"
        : "border-[#ec6b2f]/30 bg-[#ec6b2f]/10 text-[#fdba74]";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}
    >
      {TRANSFER_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function WalletPanel({
  initialWallet,
  initialTransfers,
  initialLedger,
  isPreview,
}: {
  initialWallet: WalletSummary;
  initialTransfers: WalletTransfer[];
  initialLedger: LedgerEntry[];
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [wallet, setWallet] = useState(initialWallet);
  const [transfers, setTransfers] = useState(initialTransfers);
  const [ledger] = useState(initialLedger);

  const [tab, setTab] = useState<"deposit" | "withdrawal">("deposit");
  const [method, setMethod] = useState<"zaincash" | "qicard">("zaincash");
  const [amount, setAmount] = useState(String(MIN_TRANSFER_IQD));
  const [accountRef, setAccountRef] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const amountIqd = Math.floor(Number(amount));
    if (!Number.isFinite(amountIqd) || amountIqd < MIN_TRANSFER_IQD) {
      setMessage({
        type: "error",
        text: `الحد الأدنى للعملية هو ${MIN_TRANSFER_IQD.toLocaleString("en-US")} د.ع.`,
      });
      return;
    }

    if (accountRef.trim().length < 5) {
      setMessage({
        type: "error",
        text: "يرجى إدخال رقم محفظة زين كاش أو بطاقة كي كارد بشكل صحيح.",
      });
      return;
    }

    if (tab === "withdrawal" && amountIqd > wallet.available_iqd) {
      setMessage({
        type: "error",
        text: "الرصيد المتاح غير كافٍ لإتمام طلب السحب.",
      });
      return;
    }

    if (tab === "deposit" && !receiptFile) {
      setMessage({
        type: "error",
        text: "يرجى إرفاق صورة أو ملف PDF لإيصال التحويل.",
      });
      return;
    }

    if (isPreview) {
      setMessage({
        type: "info",
        text: "وضع المعاينة المحلية: اربط Supabase وR2 لتنفيذ طلبات الإيداع والسحب الفعلية.",
      });
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const idempotencyKey = `${tab}:${crypto.randomUUID()}`;

      if (tab === "deposit") {
        const fd = new FormData();
        fd.append("file", receiptFile!);
        const uploadRes = await fetch("/api/wallet/receipt", {
          method: "POST",
          body: fd,
        });
        const uploadJson = (await uploadRes.json()) as {
          key?: string;
          error?: string;
        };
        if (!uploadRes.ok || !uploadJson.key) {
          setMessage({
            type: "error",
            text: uploadJson.error || "تعذّر رفع إيصال التحويل.",
          });
          return;
        }

        const { data, error } = await supabase.rpc("request_deposit", {
          p_method: method,
          p_amount_iqd: amountIqd,
          p_account_reference: accountRef.trim(),
          p_receipt_r2_key: uploadJson.key,
          p_idempotency_key: idempotencyKey,
        });

        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }

        if (data) {
          setTransfers((prev) => [data as WalletTransfer, ...prev]);
        }
        fetch("/api/admin/notify-whatsapp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "deposit",
            amountIqd,
            reference: `${method} / ${accountRef.trim()}`,
          }),
        }).catch(() => {});
        setReceiptFile(null);
        setAccountRef("");
        setMessage({
          type: "success",
          text: "تم إرسال طلب الإيداع بنجاح وهو الآن قيد المراجعة.",
        });
      } else {
        const { data, error } = await supabase.rpc("request_withdrawal", {
          p_method: method,
          p_amount_iqd: amountIqd,
          p_account_reference: accountRef.trim(),
          p_idempotency_key: idempotencyKey,
        });

        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }

        if (data) {
          setTransfers((prev) => [data as WalletTransfer, ...prev]);
        }
        fetch("/api/admin/notify-whatsapp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "withdrawal",
            amountIqd,
            reference: `${method} / ${accountRef.trim()}`,
          }),
        }).catch(() => {});
        setWallet((prev) => ({
          ...prev,
          available_iqd: prev.available_iqd - amountIqd,
          held_iqd: prev.held_iqd + amountIqd,
        }));
        setAccountRef("");
        setMessage({
          type: "success",
          text: "تم حجز المبلغ وإرسال طلب السحب للمراجعة.",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.02] p-1.5">
          <div className="rounded-[1.4rem] border border-white/[0.07] bg-[#171717] p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#a1a1a1]">
                الرصيد المتاح
              </span>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#ec6b2f]/15 text-[#ec6b2f]">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="stats-number mt-4 text-4xl font-black tabular-nums">
              {format(wallet.available_iqd)}
            </p>
            <p className="mt-2 text-xs text-[#a1a1a1]">
              جاهز لشراء الخدمات أو السحب الفوري
            </p>
          </div>
        </div>

        <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.02] p-1.5">
          <div className="rounded-[1.4rem] border border-white/[0.07] bg-[#171717] p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#a1a1a1]">
                الرصيد المحجوز (ضمان / سحب معلق)
              </span>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#d4d4d4]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-4 text-4xl font-black tabular-nums text-white">
              {format(wallet.held_iqd)}
            </p>
            <p className="mt-2 text-xs text-[#a1a1a1]">
              محمي حتى إكمال الطلبات أو اعتماد السحب
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Form + Transfer History */}
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        {/* Deposit / Withdrawal Form */}
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
          <div
            className="mb-5 grid grid-cols-2 rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm font-semibold"
            role="tablist"
            aria-label="نوع العملية"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "deposit"}
              onClick={() => {
                setTab("deposit");
                setMessage(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 transition ${
                tab === "deposit"
                  ? "brand-pill"
                  : "text-[#a1a1a1] hover:text-white"
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              إيداع
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "withdrawal"}
              onClick={() => {
                setTab("withdrawal");
                setMessage(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 transition ${
                tab === "withdrawal"
                  ? "brand-pill"
                  : "text-[#a1a1a1] hover:text-white"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              سحب
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="method"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                وسيلة التحويل
              </label>
              <select
                id="method"
                value={method}
                onChange={(e) =>
                  setMethod(e.target.value as "zaincash" | "qicard")
                }
                className="h-11 w-full rounded-full border border-white/15 bg-[#1f1f1f] px-4 text-sm text-white outline-none focus:border-[#ec6b2f]"
              >
                <option value="zaincash">زين كاش (ZainCash)</option>
                <option value="qicard">كي كارد (QiCard)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="amount"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                المبلغ (دينار عراقي — الحد الأدنى{" "}
                {MIN_TRANSFER_IQD.toLocaleString("en-US")} د.ع)
              </label>
              <input
                id="amount"
                type="number"
                min={MIN_TRANSFER_IQD}
                step={1000}
                dir="ltr"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="h-11 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-sm text-white outline-none focus:border-[#ec6b2f]"
              />
            </div>

            <div>
              <label
                htmlFor="accountRef"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                {method === "zaincash"
                  ? "رقم محفظة زين كاش"
                  : "رقم بطاقة / حساب كي كارد"}
              </label>
              <input
                id="accountRef"
                type="text"
                dir="ltr"
                value={accountRef}
                onChange={(e) => setAccountRef(e.target.value)}
                placeholder={
                  method === "zaincash" ? "07701234567" : "6278XXXXXXXXXXXX"
                }
                required
                className="h-11 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
              />
            </div>

            {tab === "deposit" && (
              <div>
                <label
                  htmlFor="receipt"
                  className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
                >
                  إيصال التحويل (صورة أو PDF — حد أقصى 5 MB)
                </label>
                <label
                  htmlFor="receipt"
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.02] px-4 py-4 text-sm text-[#a1a1a1] transition hover:border-[#ec6b2f]/60 hover:text-white"
                >
                  <Upload className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                  <span className="truncate">
                    {receiptFile ? receiptFile.name : "اختر ملف الإيصال..."}
                  </span>
                </label>
                <input
                  id="receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) =>
                    setReceiptFile(e.target.files?.[0] ?? null)
                  }
                  className="sr-only"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="brand-pill h-12 w-full rounded-full text-sm font-bold disabled:opacity-60"
            >
              {loading
                ? "جارٍ التنفيذ..."
                : tab === "deposit"
                  ? "إرسال طلب الإيداع"
                  : "تقديم طلب السحب"}
            </button>

            {message && (
              <div
                role="alert"
                className={`rounded-2xl border p-3.5 text-sm ${
                  message.type === "error"
                    ? "border-red-500/30 bg-red-500/10 text-red-300"
                    : message.type === "success"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-[#ec6b2f]/30 bg-[#ec6b2f]/10 text-[#fdba74]"
                }`}
              >
                {message.text}
              </div>
            )}
          </form>
        </section>

        {/* Transfers List */}
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">طلبات الإيداع والسحب</h2>
            <span className="text-xs text-[#a1a1a1]">
              {transfers.length} عملية
            </span>
          </div>

          {transfers.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#a1a1a1]">
              لا توجد طلبات تحويل مسجلة بعد.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {transfers.map((tr) => (
                <div
                  key={tr.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {tr.transfer_type === "deposit" ? "إيداع" : "سحب"} •{" "}
                        {TRANSFER_METHOD_LABELS[tr.method]}
                      </span>
                      <StatusBadge status={tr.status} />
                    </div>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-[#a1a1a1]">
                      <span dir="ltr">{tr.account_reference}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {new Date(tr.created_at).toLocaleDateString("ar-IQ")}
                      </span>
                    </p>
                    {tr.admin_note && (
                      <p className="text-xs text-[#fdba74]">
                        ملاحظة الإدارة: {tr.admin_note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {tr.receipt_r2_key && !isPreview && (
                      <a
                        href={`/api/wallet/receipt/${tr.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-[#d4d4d4] hover:text-white"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                        الإيصال
                      </a>
                    )}
                    <span className="text-sm font-black tabular-nums text-white">
                      {tr.transfer_type === "deposit" ? "+" : "-"}
                      {format(tr.amount_iqd)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Append-Only Ledger Table */}
      <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
        <h2 className="mb-4 text-lg font-bold text-white">
          سجل الحركات المالية (Ledger)
        </h2>

        {ledger.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#a1a1a1]">
            لا توجد حركات مالية بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-start text-sm">
              <thead className="border-b border-white/[0.09] text-xs text-[#a1a1a1]">
                <tr>
                  <th className="py-3 text-start font-semibold">العملية</th>
                  <th className="py-3 text-start font-semibold">التفاصيل</th>
                  <th className="py-3 text-start font-semibold">المتاح</th>
                  <th className="py-3 text-start font-semibold">المحجوز</th>
                  <th className="py-3 text-start font-semibold">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3.5 font-semibold text-white">
                      {LEDGER_TYPE_LABELS[row.entry_type] ?? row.entry_type}
                    </td>
                    <td className="py-3.5 text-[#a1a1a1]">{row.description}</td>
                    <td
                      className={`py-3.5 font-semibold tabular-nums ${
                        row.available_delta_iqd > 0
                          ? "text-emerald-400"
                          : row.available_delta_iqd < 0
                            ? "text-red-400"
                            : "text-[#a1a1a1]"
                      }`}
                    >
                      {row.available_delta_iqd > 0 ? "+" : ""}
                      {format(row.available_delta_iqd)}
                    </td>
                    <td className="py-3.5 tabular-nums text-[#d4d4d4]">
                      {row.held_delta_iqd > 0 ? "+" : ""}
                      {format(row.held_delta_iqd)}
                    </td>
                    <td className="py-3.5 text-xs text-[#a1a1a1]">
                      {new Date(row.created_at).toLocaleDateString("ar-IQ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
