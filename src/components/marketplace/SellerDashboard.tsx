"use client";

import { useState } from "react";
import Link from "next/link";
import { Pause, Plus, Send, Upload } from "lucide-react";
import { IRAQI_GOVERNORATES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/lib/types";
import { useCurrency } from "./CurrencyProvider";

export interface DashboardService {
  id: string;
  title: string;
  price_iqd: number;
  delivery_days: number;
  governorate: string;
  status: "draft" | "pending_review" | "active" | "paused" | "rejected";
  rejection_reason: string | null;
  orders_count: number;
}

export interface DashboardOrder {
  id: string;
  status: string;
  total_price_iqd: number;
  seller_net_iqd: number;
  created_at: string;
  service_title: string;
}

const SERVICE_STATUS_LABELS: Record<DashboardService["status"], string> = {
  draft: "مسودة",
  pending_review: "قيد المراجعة",
  active: "نشطة",
  paused: "متوقفة مؤقتاً",
  rejected: "مرفوضة",
};

export function SellerDashboard({
  categories,
  initialServices,
  initialOrders,
  sellerId,
  isPreview,
}: {
  categories: Category[];
  initialServices: DashboardService[];
  initialOrders: DashboardOrder[];
  sellerId: string;
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [services, setServices] = useState(initialServices);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(String(categories[0]?.id ?? 1));
  const [governorate, setGovernorate] = useState<string>(IRAQI_GOVERNORATES[0]);
  const [priceIqd, setPriceIqd] = useState("25000");
  const [deliveryDays, setDeliveryDays] = useState("3");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (title.trim().length < 8) {
      setMessage({ type: "error", text: "عنوان الخدمة يجب أن يكون 8 أحرف على الأقل." });
      return;
    }
    if (description.trim().length < 30) {
      setMessage({ type: "error", text: "وصف الخدمة يجب أن يكون 30 حرفاً على الأقل." });
      return;
    }

    const price = Math.floor(Number(priceIqd));
    const days = Math.floor(Number(deliveryDays));

    if (isPreview) {
      setServices((prev) => [
        {
          id: `preview-svc-${Date.now()}`,
          title: title.trim(),
          price_iqd: price,
          delivery_days: days,
          governorate,
          status: "pending_review",
          rejection_reason: null,
          orders_count: 0,
        },
        ...prev,
      ]);
      setTitle("");
      setDescription("");
      setInstructions("");
      setThumbFile(null);
      setMessage({
        type: "info",
        text: "تمت إضافة الخدمة محلياً بحالة (قيد المراجعة) — وضع المعاينة.",
      });
      return;
    }

    setBusy(true);
    try {
      let thumbnailUrl: string | null = null;
      if (thumbFile) {
        const fd = new FormData();
        fd.append("file", thumbFile);
        const upRes = await fetch("/api/upload/public", {
          method: "POST",
          body: fd,
        });
        const upJson = (await upRes.json()) as { url?: string; error?: string };
        if (!upRes.ok || !upJson.url) {
          setMessage({ type: "error", text: upJson.error || "تعذّر رفع الصورة." });
          return;
        }
        thumbnailUrl = upJson.url;
      }

      const supabase = createClient();
      const { data, error } = await supabase
        .from("services")
        .insert({
          seller_id: sellerId,
          category_id: Number(categoryId),
          title: title.trim(),
          description: description.trim(),
          buyer_instructions: instructions.trim(),
          price_iqd: price,
          delivery_days: days,
          governorate,
          thumbnail_url: thumbnailUrl,
          status: "pending_review",
        })
        .select(
          "id, title, price_iqd, delivery_days, governorate, status, rejection_reason, orders_count"
        )
        .single();

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }

      setServices((prev) => [data as DashboardService, ...prev]);
      fetch("/api/admin/notify-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "new_service",
          amountIqd: price,
          reference: title.trim(),
        }),
      }).catch(() => {});
      setTitle("");
      setDescription("");
      setInstructions("");
      setThumbFile(null);
      setMessage({
        type: "success",
        text: "تم إرسال الخدمة للمراجعة. ستظهر في الكتالوج فور اعتمادها.",
      });
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (
    id: string,
    next: "paused" | "pending_review"
  ) => {
    setMessage(null);
    if (isPreview) {
      setServices((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: next } : s))
      );
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("services")
      .update({ status: next })
      .eq("id", id);
    if (error) {
      setMessage({ type: "error", text: error.message });
      return;
    }
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: next } : s))
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[440px_1fr]">
      {/* Create Service Form */}
      <form
        onSubmit={handleCreate}
        className="h-fit space-y-4 rounded-3xl border border-white/10 bg-[#171717] p-6"
      >
        <div className="flex items-center gap-2 text-base font-bold text-white">
          <Plus className="h-5 w-5 text-[#ec6b2f]" aria-hidden="true" />
          إضافة خدمة جديدة
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="عنوان الخدمة (مثال: تصميم شعار احترافي...)"
          required
          className="h-11 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
        />

        <div className="grid grid-cols-2 gap-3">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-11 rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none focus:border-[#ec6b2f]"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name_ar}
              </option>
            ))}
          </select>

          <select
            value={governorate}
            onChange={(e) => setGovernorate(e.target.value)}
            className="h-11 rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none focus:border-[#ec6b2f]"
          >
            {IRAQI_GOVERNORATES.map((gov) => (
              <option key={gov} value={gov}>
                {gov}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a1]">
              السعر (د.ع)
            </label>
            <input
              type="number"
              min={5000}
              step={1000}
              dir="ltr"
              value={priceIqd}
              onChange={(e) => setPriceIqd(e.target.value)}
              required
              className="h-11 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-sm text-white outline-none focus:border-[#ec6b2f]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#a1a1a1]">
              مدة التسليم (أيام)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              dir="ltr"
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(e.target.value)}
              required
              className="h-11 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-sm text-white outline-none focus:border-[#ec6b2f]"
            />
          </div>
        </div>

        <textarea
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="وصف مفصل للخدمة وما سيحصل عليه المشتري (30 حرفاً على الأقل)..."
          required
          className="w-full rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
        />

        <textarea
          rows={2}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="تعليمات للمشتري قبل البدء (اختياري)..."
          className="w-full rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
        />

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.02] px-4 py-3 text-xs text-[#a1a1a1] hover:border-[#ec6b2f]/60 hover:text-white">
          <Upload className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
          <span className="truncate">
            {thumbFile ? thumbFile.name : "صورة غلاف الخدمة (اختياري — JPEG/PNG/WebP)"}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setThumbFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>

        {message && (
          <div
            role="alert"
            className={`rounded-2xl border p-3 text-xs ${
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

        <button
          type="submit"
          disabled={busy}
          className="brand-pill inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-sm font-bold disabled:opacity-60"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {busy ? "جارٍ الإرسال..." : "إرسال الخدمة للمراجعة"}
        </button>
      </form>

      {/* Services & Orders Lists */}
      <div className="space-y-6">
        <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
          <h2 className="mb-4 text-lg font-bold text-white">
            خدماتي ({services.length})
          </h2>
          {services.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#a1a1a1]">
              لم تضف أي خدمة بعد.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {services.map((svc) => (
                <div
                  key={svc.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-white">{svc.title}</p>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-[#fdba74]">
                        {SERVICE_STATUS_LABELS[svc.status]}
                      </span>
                    </div>
                    <p className="text-xs text-[#a1a1a1]">
                      {format(svc.price_iqd)} • {svc.delivery_days} يوم •{" "}
                      {svc.governorate} • {svc.orders_count} طلب
                    </p>
                    {svc.rejection_reason && (
                      <p className="text-xs text-red-300">
                        سبب الرفض: {svc.rejection_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {svc.status === "active" && (
                      <button
                        type="button"
                        onClick={() => updateStatus(svc.id, "paused")}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white hover:bg-white/10"
                      >
                        <Pause className="h-3 w-3" aria-hidden="true" />
                        إيقاف مؤقت
                      </button>
                    )}
                    {(svc.status === "paused" || svc.status === "rejected" || svc.status === "draft") && (
                      <button
                        type="button"
                        onClick={() => updateStatus(svc.id, "pending_review")}
                        className="brand-pill inline-flex h-8 items-center rounded-full px-3 text-xs font-bold"
                      >
                        إرسال للمراجعة
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
          <h2 className="mb-4 text-lg font-bold text-white">
            الطلبات الأخيرة ({initialOrders.length})
          </h2>
          {initialOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#a1a1a1]">
              لا توجد طلبات حالياً.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {initialOrders.map((ord) => (
                <Link
                  key={ord.id}
                  href={`/orders/${ord.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0 hover:opacity-90"
                >
                  <div>
                    <p className="text-sm font-bold text-white">
                      {ord.service_title}
                    </p>
                    <p className="text-xs text-[#a1a1a1]">
                      {ORDER_STATUS_LABELS[ord.status] ?? ord.status} •{" "}
                      {new Date(ord.created_at).toLocaleDateString("ar-IQ")}
                    </p>
                  </div>
                  <span className="text-sm font-black text-[#ec6b2f] tabular-nums">
                    {format(ord.total_price_iqd)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
