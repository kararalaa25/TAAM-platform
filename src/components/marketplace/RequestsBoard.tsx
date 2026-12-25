"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Clock,
  MapPin,
  MessageSquarePlus,
  Plus,
  Send,
} from "lucide-react";
import { IRAQI_GOVERNORATES } from "@/lib/constants";
import type { RequestOfferItem, ServiceRequestItem } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/lib/types";
import { useCurrency } from "./CurrencyProvider";

export function RequestsBoard({
  categories,
  initialRequests,
  currentUserId,
  isPreview,
}: {
  categories: Category[];
  initialRequests: ServiceRequestItem[];
  currentUserId: string | null;
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [requests, setRequests] = useState(initialRequests);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [govFilter, setGovFilter] = useState("");

  // Post new request state
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(String(categories[0]?.id ?? 1));
  const [governorate, setGovernorate] = useState<string>(IRAQI_GOVERNORATES[0]);
  const [budget, setBudget] = useState("50000");
  const [days, setDays] = useState("3");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  // Offer state per request
  const [openOfferReqId, setOpenOfferReqId] = useState<string | null>(null);
  const [offersByReq, setOffersByReq] = useState<Record<string, RequestOfferItem[]>>({});
  const [offerPrice, setOfferPrice] = useState("45000");
  const [offerDays, setOfferDays] = useState("3");
  const [offerMessage, setOfferMessage] = useState("");

  const filtered = requests.filter((req) => {
    if (categoryFilter && req.category?.slug !== categoryFilter) return false;
    if (govFilter && req.governorate !== govFilter) return false;
    return true;
  });

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (title.trim().length < 8) {
      setFeedback({ type: "error", text: "عنوان الطلب يجب أن يكون 8 أحرف على الأقل." });
      return;
    }
    if (description.trim().length < 20) {
      setFeedback({ type: "error", text: "تفاصيل الطلب يجب أن تكون 20 حرفاً على الأقل." });
      return;
    }

    const cat = categories.find((c) => String(c.id) === categoryId);

    if (isPreview) {
      setRequests((prev) => [
        {
          id: `req-local-${Date.now()}`,
          buyer_id: currentUserId ?? "buyer-preview",
          category_id: Number(categoryId),
          title: title.trim(),
          description: description.trim(),
          budget_iqd: Math.floor(Number(budget)),
          delivery_days: Math.floor(Number(days)),
          governorate,
          status: "open",
          offers_count: 0,
          created_at: new Date().toISOString(),
          category: cat ? { id: cat.id, slug: cat.slug, name_ar: cat.name_ar } : undefined,
          buyer: { full_name: "أنت" },
        },
        ...prev,
      ]);
      setTitle("");
      setDescription("");
      setShowForm(false);
      setFeedback({
        type: "info",
        text: "تم نشر الطلب محلياً (طبّق migration 0004 على Supabase لحفظ الطلبات فعلياً).",
      });
      return;
    }

    if (!currentUserId) {
      setFeedback({ type: "error", text: "يرجى تسجيل الدخول أولاً لنشر طلب خدمة." });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("service_requests")
        .insert({
          buyer_id: currentUserId,
          category_id: Number(categoryId),
          title: title.trim(),
          description: description.trim(),
          budget_iqd: Math.floor(Number(budget)),
          delivery_days: Math.floor(Number(days)),
          governorate,
        })
        .select(
          `
          *,
          category:categories(id, slug, name_ar),
          buyer:profiles!service_requests_buyer_id_fkey(full_name)
        `
        )
        .single();

      if (error) {
        setFeedback({ type: "error", text: error.message });
        return;
      }

      setRequests((prev) => [data as unknown as ServiceRequestItem, ...prev]);
      fetch("/api/admin/notify-whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "new_request",
          amountIqd: Math.floor(Number(budget)),
          reference: title.trim(),
        }),
      }).catch(() => {});
      setTitle("");
      setDescription("");
      setShowForm(false);
      setFeedback({ type: "success", text: "تم نشر طلبك بنجاح! سيبدأ المستقلون بتقديم عروضهم." });
    } finally {
      setBusy(false);
    }
  };

  const toggleOffers = async (reqId: string) => {
    if (openOfferReqId === reqId) {
      setOpenOfferReqId(null);
      return;
    }
    setOpenOfferReqId(reqId);

    if (isPreview || !currentUserId || offersByReq[reqId]) return;

    const supabase = createClient();
    const { data } = await supabase
      .from("service_request_offers")
      .select(
        `
        id, request_id, seller_id, price_iqd, delivery_days, message, created_at,
        seller:profiles!service_request_offers_seller_id_fkey(id, full_name, is_kyc_verified, rating_avg)
      `
      )
      .eq("request_id", reqId)
      .order("created_at", { ascending: true });

    setOffersByReq((prev) => ({
      ...prev,
      [reqId]: (data ?? []) as unknown as RequestOfferItem[],
    }));
  };

  const handleSubmitOffer = async (e: React.FormEvent, req: ServiceRequestItem) => {
    e.preventDefault();
    setFeedback(null);

    if (offerMessage.trim().length < 10) {
      setFeedback({ type: "error", text: "اكتب رسالة عرض واضحة (10 أحرف على الأقل)." });
      return;
    }

    if (isPreview) {
      const localOffer: RequestOfferItem = {
        id: `offer-${Date.now()}`,
        request_id: req.id,
        seller_id: currentUserId ?? "seller-preview",
        price_iqd: Math.floor(Number(offerPrice)),
        delivery_days: Math.floor(Number(offerDays)),
        message: offerMessage.trim(),
        created_at: new Date().toISOString(),
        seller: {
          id: "seller-preview",
          full_name: "أنت (معاينة)",
          is_kyc_verified: true,
          rating_avg: 5.0,
        },
      };
      setOffersByReq((prev) => ({
        ...prev,
        [req.id]: [...(prev[req.id] ?? []), localOffer],
      }));
      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id ? { ...r, offers_count: r.offers_count + 1 } : r
        )
      );
      setOfferMessage("");
      setFeedback({ type: "info", text: "تمت إضافة العرض محلياً (وضع المعاينة)." });
      return;
    }

    if (!currentUserId) {
      setFeedback({ type: "error", text: "يرجى تسجيل الدخول أولاً لتقديم عرض." });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("service_request_offers")
        .insert({
          request_id: req.id,
          seller_id: currentUserId,
          price_iqd: Math.floor(Number(offerPrice)),
          delivery_days: Math.floor(Number(offerDays)),
          message: offerMessage.trim(),
        })
        .select(
          `
          id, request_id, seller_id, price_iqd, delivery_days, message, created_at,
          seller:profiles!service_request_offers_seller_id_fkey(id, full_name, is_kyc_verified, rating_avg)
        `
        )
        .single();

      if (error) {
        setFeedback({ type: "error", text: error.message });
        return;
      }

      setOffersByReq((prev) => ({
        ...prev,
        [req.id]: [...(prev[req.id] ?? []), data as unknown as RequestOfferItem],
      }));
      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id ? { ...r, offers_count: r.offers_count + 1 } : r
        )
      );
      setOfferMessage("");
      setFeedback({ type: "success", text: "تم إرسال عرضك لصاحب الطلب بنجاح." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Filters + New Request Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="تصفية حسب التصنيف"
            className="h-10 rounded-full border border-white/15 bg-[#1f1f1f] px-4 text-sm text-white outline-none focus:border-[#ec6b2f]"
          >
            <option value="">كل التصنيفات</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name_ar}
              </option>
            ))}
          </select>

          <select
            value={govFilter}
            onChange={(e) => setGovFilter(e.target.value)}
            aria-label="تصفية حسب المحافظة"
            className="h-10 rounded-full border border-white/15 bg-[#1f1f1f] px-4 text-sm text-white outline-none focus:border-[#ec6b2f]"
          >
            <option value="">كل المحافظات (18)</option>
            {IRAQI_GOVERNORATES.map((gov) => (
              <option key={gov} value={gov}>
                {gov}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="brand-pill inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-sm font-bold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          انشر طلب خدمة
        </button>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : feedback.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-[#ec6b2f]/30 bg-[#ec6b2f]/10 text-[#fdba74]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* New Request Form */}
      {showForm && (
        <form
          onSubmit={handleCreateRequest}
          className="space-y-4 rounded-3xl border border-[#ec6b2f]/30 bg-[#171717] p-6"
        >
          <h2 className="text-lg font-bold text-white">طلب خدمة غير موجودة؟ انشرها الآن</h2>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان واضح للطلب (مثال: أحتاج تصميم هوية بصرية لمتجر...)"
            required
            className="h-11 w-full rounded-full border border-white/15 bg-white/[0.04] px-4 text-sm text-white outline-none focus:border-[#ec6b2f]"
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-11 rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none"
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
              className="h-11 rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none"
            >
              {IRAQI_GOVERNORATES.map((gov) => (
                <option key={gov} value={gov}>
                  {gov}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={5000}
              step={5000}
              dir="ltr"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="الميزانية د.ع"
              required
              className="h-11 rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-sm text-white outline-none focus:border-[#ec6b2f]"
            />

            <input
              type="number"
              min={1}
              max={90}
              dir="ltr"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              placeholder="المدة بالأيام"
              required
              className="h-11 rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-sm text-white outline-none focus:border-[#ec6b2f]"
            />
          </div>

          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="اشرح تفاصيل العمل المطلوب بوضوح لتصلك عروض دقيقة من المستقلين..."
            required
            className="w-full rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-sm text-white outline-none focus:border-[#ec6b2f]"
          />

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={busy}
              className="brand-pill h-11 rounded-full px-7 text-sm font-bold disabled:opacity-60"
            >
              {busy ? "جارٍ النشر..." : "نشر الطلب"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="h-11 rounded-full border border-white/15 px-5 text-sm text-[#d4d4d4] hover:bg-white/5"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Requests List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#171717] p-12 text-center text-sm text-[#a1a1a1]">
            لا توجد طلبات مفتوحة مطابقة للتصفية الحالية.
          </div>
        ) : (
          filtered.map((req) => {
            const expanded = openOfferReqId === req.id;
            const offers = offersByReq[req.id] ?? [];
            const isOwner = currentUserId !== null && req.buyer_id === currentUserId;

            return (
              <article
                key={req.id}
                className="rounded-3xl border border-white/10 bg-[#171717] p-6 transition hover:border-white/20"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-[#ec6b2f]/15 px-2.5 py-0.5 font-semibold text-[#ec6b2f]">
                        {req.category?.name_ar ?? "خدمة"}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#a1a1a1]">
                        <MapPin className="h-3 w-3 text-[#ec6b2f]" aria-hidden="true" />
                        {req.governorate}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#a1a1a1]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {req.delivery_days} يوم
                      </span>
                      <span className="text-[#a1a1a1]">
                        • بواسطة {req.buyer?.full_name ?? "مشتري"}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white">{req.title}</h3>
                    <p className="text-sm leading-6 text-[#d4d4d4]">
                      {req.description}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <p className="text-xl font-black text-white tabular-nums">
                      {format(req.budget_iqd)}
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleOffers(req.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white transition hover:border-[#ec6b2f]/50"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                      {req.offers_count} عروض • {expanded ? "إخفاء" : "قدّم عرضك"}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-5 space-y-4 border-t border-white/[0.08] pt-5">
                    {offers.length > 0 && (
                      <div className="space-y-2.5">
                        {offers.map((offer) => (
                          <div
                            key={offer.id}
                            className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <Link
                                href={`/u/${offer.seller?.id ?? offer.seller_id}`}
                                className="inline-flex items-center gap-1.5 font-bold text-white hover:text-[#ec6b2f]"
                              >
                                {offer.seller?.full_name ?? "مستقل"}
                                {offer.seller?.is_kyc_verified && (
                                  <BadgeCheck className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                                )}
                              </Link>
                              <span className="font-bold text-[#ec6b2f] tabular-nums">
                                {format(offer.price_iqd)} • {offer.delivery_days} يوم
                              </span>
                            </div>
                            <p className="mt-2 text-xs leading-6 text-[#d4d4d4]">
                              {offer.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {!isOwner && (
                      <form
                        onSubmit={(e) => handleSubmitOffer(e, req)}
                        className="space-y-3 rounded-2xl border border-white/10 bg-[#121212] p-4"
                      >
                        <p className="text-xs font-bold text-white">
                          قدّم عرضك على هذا الطلب
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            type="number"
                            min={5000}
                            step={1000}
                            dir="ltr"
                            value={offerPrice}
                            onChange={(e) => setOfferPrice(e.target.value)}
                            placeholder="سعرك (د.ع)"
                            required
                            className="h-10 rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-xs text-white outline-none focus:border-[#ec6b2f]"
                          />
                          <input
                            type="number"
                            min={1}
                            max={90}
                            dir="ltr"
                            value={offerDays}
                            onChange={(e) => setOfferDays(e.target.value)}
                            placeholder="مدة التنفيذ (أيام)"
                            required
                            className="h-10 rounded-full border border-white/15 bg-white/[0.04] px-4 text-start text-xs text-white outline-none focus:border-[#ec6b2f]"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={offerMessage}
                          onChange={(e) => setOfferMessage(e.target.value)}
                          placeholder="اشرح كيف ستنفذ هذا الطلب ولماذا أنت الأنسب..."
                          required
                          className="w-full rounded-2xl border border-white/15 bg-white/[0.04] p-3 text-xs text-white outline-none focus:border-[#ec6b2f]"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="brand-pill inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-xs font-bold disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          إرسال العرض
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
