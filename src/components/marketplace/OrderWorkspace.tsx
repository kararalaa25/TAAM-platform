"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  OrderDeliverable,
  OrderDetail,
  OrderMessage,
} from "@/lib/orders";
import { useCurrency } from "./CurrencyProvider";
import { OrderChat } from "./OrderChat";
import { OrderTimeline } from "./OrderTimeline";
import { ReviewForm } from "./ReviewForm";

export function OrderWorkspace({
  initialOrder,
  initialMessages,
  initialDeliverables,
  currentUserId,
  viewerRole,
  isPreview,
}: {
  initialOrder: OrderDetail;
  initialMessages: OrderMessage[];
  initialDeliverables: OrderDeliverable[];
  currentUserId: string;
  viewerRole: "buyer" | "seller" | "admin";
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [order, setOrder] = useState(initialOrder);
  const [deliverables, setDeliverables] = useState(initialDeliverables);

  const [requirements, setRequirements] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [deliveryFile, setDeliveryFile] = useState<File | null>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [showDispute, setShowDispute] = useState(false);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const isBuyer = viewerRole === "buyer" || isPreview;
  const isSeller = viewerRole === "seller" || isPreview;

  const runRpc = async (
    name: string,
    args: Record<string, unknown>,
    successMsg: string,
    previewNextStatus?: OrderDetail["status"]
  ) => {
    setFeedback(null);
    if (isPreview) {
      if (previewNextStatus) {
        setOrder((prev) => ({
          ...prev,
          status: previewNextStatus,
          requirements:
            name === "submit_order_requirements"
              ? String(args.p_requirements ?? "")
              : prev.requirements,
          auto_release_at:
            previewNextStatus === "delivered"
              ? new Date(Date.now() + 72 * 3600 * 1000).toISOString()
              : null,
        }));
      }
      setFeedback({ type: "success", text: `${successMsg} (معاينة محلية)` });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc(name, args);
      if (error) {
        setFeedback({ type: "error", text: error.message });
        return;
      }
      if (data && typeof data === "object" && "status" in data) {
        setOrder((prev) => ({ ...prev, ...(data as Partial<OrderDetail>) }));
      } else if (previewNextStatus) {
        setOrder((prev) => ({ ...prev, status: previewNextStatus }));
      }
      if (name === "open_dispute") {
        fetch("/api/admin/notify-whatsapp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "dispute",
            amountIqd: order.total_price_iqd,
            reference: order.id.slice(0, 8),
          }),
        }).catch(() => {});
      }
      setFeedback({ type: "success", text: successMsg });
    } finally {
      setBusy(false);
    }
  };

  const handleDeliver = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (deliveryFile && !isPreview) {
      setBusy(true);
      try {
        const fd = new FormData();
        fd.append("file", deliveryFile);
        fd.append("note", deliveryNote.trim());
        const res = await fetch(`/api/orders/${order.id}/deliverables`, {
          method: "POST",
          body: fd,
        });
        const json = (await res.json()) as {
          deliverable?: OrderDeliverable;
          error?: string;
        };
        if (!res.ok) {
          setFeedback({
            type: "error",
            text: json.error || "تعذّر رفع ملف التسليم.",
          });
          return;
        }
        if (json.deliverable) {
          setDeliverables((prev) => [...prev, json.deliverable!]);
        }
      } finally {
        setBusy(false);
      }
    }

    await runRpc(
      "deliver_order",
      { p_order_id: order.id, p_note: deliveryNote.trim() },
      "تم تسليم الطلب وبدأ عداد الإكمال التلقائي (72 ساعة).",
      "delivered"
    );
    setDeliveryFile(null);
    setDeliveryNote("");
  };

  return (
    <div className="space-y-6">
      <OrderTimeline status={order.status} />

      {feedback && (
        <div
          role="alert"
          className={`rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Main Column */}
        <div className="space-y-6">
          {/* Buyer Requirements Form */}
          {order.status === "awaiting_requirements" && isBuyer && (
            <section className="rounded-3xl border border-[#ec6b2f]/30 bg-[#171717] p-6">
              <h2 className="text-base font-bold text-white">
                أرسل متطلبات الطلب لبدء التنفيذ
              </h2>
              <p className="mt-1 text-xs text-[#a1a1a1]">
                لن يبدأ عداد التسليم ({order.delivery_days} يوم) حتى ترسل تفاصيل
                المشروع. يمكنك الإلغاء واسترجاع المبلغ كاملاً قبل البدء.
              </p>
              <textarea
                rows={4}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="اكتب جميع التفاصيل والملاحظات المطلوبة لإنجاز الخدمة..."
                className="mt-4 w-full rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
              />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy || requirements.trim().length < 5}
                  onClick={() =>
                    runRpc(
                      "submit_order_requirements",
                      {
                        p_order_id: order.id,
                        p_requirements: requirements.trim(),
                      },
                      "تم إرسال المتطلبات وبدأ تنفيذ الطلب.",
                      "in_progress"
                    )
                  }
                  className="brand-pill inline-flex h-11 items-center gap-1.5 rounded-full px-6 text-sm font-bold disabled:opacity-50"
                >
                  إرسال المتطلبات والبدء
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runRpc(
                      "cancel_order_unstarted",
                      { p_order_id: order.id },
                      "تم إلغاء الطلب واسترجاع كامل المبلغ لمحفظتك.",
                      "cancelled"
                    )
                  }
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-5 text-sm font-semibold text-red-300 hover:bg-red-500/20"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  إلغاء الطلب واسترجاع الرصيد
                </button>
              </div>
            </section>
          )}

          {/* Submitted Requirements Display */}
          {order.requirements && (
            <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
              <h2 className="text-sm font-bold text-white">متطلبات المشتري</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#d4d4d4]">
                {order.requirements}
              </p>
            </section>
          )}

          {/* Seller Deliver Form */}
          {(order.status === "in_progress" || order.status === "revision") &&
            isSeller && (
              <form
                onSubmit={handleDeliver}
                className="rounded-3xl border border-white/10 bg-[#171717] p-6"
              >
                <h2 className="text-base font-bold text-white">تسليم العمل</h2>
                <p className="mt-1 text-xs text-[#a1a1a1]">
                  ارفع ملف التسليم النهائي (محمي داخل R2 الخاص، حد أقصى 25 MB).
                </p>

                <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.02] px-4 py-4 text-sm text-[#a1a1a1] hover:border-[#ec6b2f]/60 hover:text-white">
                  <Upload className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                  <span className="truncate">
                    {deliveryFile ? deliveryFile.name : "اختر ملف التسليم..."}
                  </span>
                  <input
                    type="file"
                    onChange={(e) =>
                      setDeliveryFile(e.target.files?.[0] ?? null)
                    }
                    className="sr-only"
                  />
                </label>

                <textarea
                  rows={3}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="ملاحظة التسليم للمشتري..."
                  className="mt-3 w-full rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
                />

                <button
                  type="submit"
                  disabled={busy}
                  className="brand-pill mt-4 inline-flex h-11 items-center gap-1.5 rounded-full px-6 text-sm font-bold disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  تسليم الطلب الآن
                </button>
              </form>
            )}

          {/* Buyer Accept / Revision Actions */}
          {order.status === "delivered" && isBuyer && (
            <section className="rounded-3xl border border-emerald-500/25 bg-[#171717] p-6">
              <h2 className="text-base font-bold text-white">
                تم تسليم العمل — بانتظار موافقتك
              </h2>
              {order.auto_release_at && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#a1a1a1]">
                  <Clock className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                  سيكتمل الطلب تلقائياً في{" "}
                  {new Date(order.auto_release_at).toLocaleString("ar-IQ")} إذا
                  لم تطلب تعديلاً.
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runRpc(
                      "release_order_escrow",
                      { p_order_id: order.id },
                      "تم قبول التسليم وتحرير المبلغ للبائع بنجاح.",
                      "completed"
                    )
                  }
                  className="brand-pill inline-flex h-11 items-center gap-1.5 rounded-full px-6 text-sm font-bold disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  قبول التسليم وإكمال الطلب
                </button>
              </div>

              <div className="mt-4 border-t border-white/[0.08] pt-4">
                <input
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="أو اكتب سبب طلب التعديل..."
                  className="h-10 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
                />
                <button
                  type="button"
                  disabled={busy || !revisionNote.trim()}
                  onClick={() =>
                    runRpc(
                      "request_revision",
                      { p_order_id: order.id, p_note: revisionNote.trim() },
                      "تم إرسال طلب التعديل وإيقاف عداد الإكمال التلقائي.",
                      "revision"
                    )
                  }
                  className="mt-2.5 inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  طلب تعديل
                </button>
              </div>
            </section>
          )}

          {/* 3-Axis Review (completed orders only) */}
          {order.status === "completed" && (
            <ReviewForm
              orderId={order.id}
              isBuyer={isBuyer}
              isSeller={isSeller}
              isPreview={isPreview}
            />
          )}

          {/* Deliverables List */}
          {deliverables.length > 0 && (
            <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
              <h2 className="mb-3 text-base font-bold text-white">
                ملفات التسليم
              </h2>
              <div className="space-y-2">
                {deliverables.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {d.file_name}
                      </p>
                      <p className="text-xs text-[#a1a1a1]">
                        {(d.size_bytes / 1024).toFixed(1)} KB
                        {d.note ? ` • ${d.note}` : ""}
                      </p>
                    </div>
                    <a
                      href={`/api/orders/${order.id}/deliverables/${d.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                      تحميل
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Realtime Chat */}
          <OrderChat
            orderId={order.id}
            orderStatus={order.status}
            currentUserId={currentUserId}
            initialMessages={initialMessages}
            isPreview={isPreview}
          />
        </div>

        {/* Summary Sidebar */}
        <aside className="space-y-5">
          <div className="space-y-5 lg:sticky lg:top-22">
            <div className="rounded-3xl border border-white/10 bg-[#171717] p-6">
              <h2 className="text-sm font-bold text-white">ملخص الضمان المالي</h2>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#a1a1a1]">سعر الخدمة الأساسي</dt>
                  <dd className="font-semibold text-white tabular-nums">
                    {format(order.base_price_iqd)}
                  </dd>
                </div>
                {order.extras_price_iqd > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[#a1a1a1]">التطويرات الإضافية</dt>
                    <dd className="font-semibold text-white tabular-nums">
                      {format(order.extras_price_iqd)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-white/[0.08] pt-2.5">
                  <dt className="font-bold text-white">الإجمالي المحجوز</dt>
                  <dd className="font-black text-[#ec6b2f] tabular-nums">
                    {format(order.total_price_iqd)}
                  </dd>
                </div>
                <div className="flex justify-between text-xs text-[#a1a1a1]">
                  <dt>عمولة المنصة ({order.platform_fee_percent}% على البائع)</dt>
                  <dd className="tabular-nums">{format(order.platform_fee_iqd)}</dd>
                </div>
                <div className="flex justify-between text-xs text-[#a1a1a1]">
                  <dt>صافي البائع</dt>
                  <dd className="tabular-nums">{format(order.seller_net_iqd)}</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-xs leading-5 text-[#a1a1a1]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#ec6b2f]" aria-hidden="true" />
                <span>
                  سعر الدولار المرجعي لهذا الطلب:{" "}
                  {order.fx_iqd_per_usd.toLocaleString("en-US")} د.ع
                </span>
              </div>
            </div>

            {/* Parties */}
            <div className="rounded-3xl border border-white/10 bg-[#171717] p-6 text-sm">
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-[#a1a1a1]">المشتري</p>
                  <p className="font-bold text-white">
                    {order.buyer?.full_name ?? "مشتري"}
                  </p>
                </div>
                <div className="border-t border-white/[0.08] pt-3">
                  <p className="text-xs text-[#a1a1a1]">البائع</p>
                  <p className="flex items-center gap-1.5 font-bold text-white">
                    {order.seller?.full_name ?? "بائع"}
                    {order.seller?.is_kyc_verified && (
                      <BadgeCheck className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Open Dispute */}
            {(order.status === "in_progress" ||
              order.status === "delivered" ||
              order.status === "revision") && (
              <div className="rounded-3xl border border-white/10 bg-[#171717] p-5">
                {!showDispute ? (
                  <button
                    type="button"
                    onClick={() => setShowDispute(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/15"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    فتح نزاع ومراجعة الإدارة
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <textarea
                      rows={3}
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value)}
                      placeholder="اشرح سبب النزاع بوضوح..."
                      className="w-full rounded-2xl border border-red-500/30 bg-white/[0.04] p-3 text-xs text-white outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy || disputeReason.trim().length < 10}
                        onClick={() =>
                          runRpc(
                            "open_dispute",
                            {
                              p_order_id: order.id,
                              p_reason: disputeReason.trim(),
                            },
                            "تم فتح النزاع وتجميد الإكمال التلقائي حتى مراجعة الإدارة.",
                            "disputed"
                          )
                        }
                        className="flex-1 rounded-full bg-red-600 py-2 text-xs font-bold text-white disabled:opacity-50"
                      >
                        تأكيد النزاع
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDispute(false)}
                        className="rounded-full border border-white/15 px-4 py-2 text-xs text-[#d4d4d4]"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
