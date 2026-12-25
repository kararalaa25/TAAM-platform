"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, ShieldCheck } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ServiceExtra } from "@/lib/types";
import { useCurrency } from "./CurrencyProvider";

export function ServiceExtrasPicker({
  serviceId,
  basePriceIqd,
  baseDeliveryDays,
  extras,
}: {
  serviceId: string;
  basePriceIqd: number;
  baseDeliveryDays: number;
  extras: ServiceExtra[];
}) {
  const router = useRouter();
  const { format } = useCurrency();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleExtra = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedExtras = extras.filter((e) => selectedIds.includes(e.id));
  const extrasTotal = selectedExtras.reduce((sum, e) => sum + e.price_iqd, 0);
  const totalDays = Math.max(
    1,
    baseDeliveryDays + selectedExtras.reduce((sum, e) => sum + e.extra_days, 0)
  );
  const totalIqd = basePriceIqd + extrasTotal;

  const handleOrder = async () => {
    setError(null);
    if (!isSupabaseConfigured() || serviceId.startsWith("preview-")) {
      router.push("/orders/preview-order-1");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        const next =
          selectedIds.length > 0
            ? `/services/${serviceId}?extras=${selectedIds.join(",")}`
            : `/services/${serviceId}`;
        router.push(`/login?next=${encodeURIComponent(next)}`);
        return;
      }

      const { data, error: rpcErr } = await supabase.rpc(
        "create_order_with_escrow",
        {
          p_service_id: serviceId,
          p_selected_extra_ids: selectedIds,
          p_idempotency_key: `order:${user.id}:${serviceId}:${crypto.randomUUID()}`,
        }
      );

      if (rpcErr) {
        setError(
          rpcErr.message.includes("INSUFFICIENT_FUNDS")
            ? "الرصيد المتاح في محفظتك غير كافٍ. يرجى شحن المحفظة أولاً."
            : rpcErr.message
        );
        return;
      }

      const orderId = (data as { id?: string } | null)?.id;
      if (orderId) {
        fetch("/api/admin/notify-whatsapp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "new_order",
            amountIqd: totalIqd,
            reference: orderId.slice(0, 8),
          }),
        }).catch(() => {});
        router.push(`/orders/${orderId}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-[#171717] p-6">
      <div className="flex items-baseline justify-between gap-2 border-b border-white/[0.09] pb-4">
        <span className="text-sm font-medium text-[#a1a1a1]">سعر الخدمة</span>
        <span className="text-2xl font-black text-white tabular-nums">
          {format(totalIqd)}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-[#a1a1a1]">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
          مدة التسليم المقدرة
        </span>
        <span className="font-semibold text-white">{totalDays} يوم</span>
      </div>

      {extras.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2.5 text-sm font-bold text-white">
            تطويرات إضافية اختيارية
          </h3>
          <div className="space-y-2">
            {extras.map((extra) => {
              const checked = selectedIds.includes(extra.id);
              return (
                <button
                  key={extra.id}
                  type="button"
                  onClick={() => toggleExtra(extra.id)}
                  className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3.5 text-start text-sm transition ${
                    checked
                      ? "border-[#ec6b2f] bg-[#ec6b2f]/10"
                      : "border-white/10 bg-white/[0.02] hover:border-white/25"
                  }`}
                  aria-pressed={checked}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-[#ec6b2f] bg-[#ec6b2f] text-white"
                          : "border-white/25 bg-transparent"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                    </span>
                    <div>
                      <p className="font-medium text-white">{extra.title}</p>
                      {extra.extra_days !== 0 && (
                        <p className="text-xs text-[#a1a1a1]">
                          {extra.extra_days > 0
                            ? `+${extra.extra_days} يوم إضافي`
                            : `${extra.extra_days} يوم (تسليم أسرع)`}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold text-[#ec6b2f]">
                    +{format(extra.price_iqd)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
        >
          {error}
        </div>
      )}

      <button
        type="button"
        disabled={submitting}
        onClick={handleOrder}
        className="brand-pill mt-5 flex h-12 w-full items-center justify-center rounded-full px-5 text-sm font-bold shadow-sm disabled:opacity-60"
      >
        {submitting
          ? "جارٍ حجز الضمان..."
          : `اطلب الخدمة الآن — ${format(totalIqd)}`}
      </button>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5 text-xs leading-5 text-[#a1a1a1]">
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[#ec6b2f]"
          aria-hidden="true"
        />
        <span>
          يُحجز المبلغ بأمان داخل المنصة ولا يُحوّل للبائع إلا بعد موافقتك على
          التسليم (أو تلقائياً بعد 72 ساعة). عمولة المشتري: 0%.
        </span>
      </div>
    </div>
  );
}
