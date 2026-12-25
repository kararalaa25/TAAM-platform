"use client";

import { useState } from "react";
import { BadgeCheck, Check, ShieldAlert, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useCurrency } from "./CurrencyProvider";

export interface AdminServiceRow {
  id: string;
  title: string;
  price_iqd: number;
  governorate: string;
  status: string;
  seller_name: string;
}

export interface AdminDisputeRow {
  id: string;
  order_id: string;
  reason: string;
  status: string;
  total_price_iqd: number;
}

export interface AdminProfileRow {
  id: string;
  full_name: string;
  governorate: string;
  is_kyc_verified: boolean;
  completed_orders_count: number;
}

export function AdminOperations({
  initialServices,
  initialDisputes,
  initialProfiles,
  isPreview,
}: {
  initialServices: AdminServiceRow[];
  initialDisputes: AdminDisputeRow[];
  initialProfiles: AdminProfileRow[];
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [services, setServices] = useState(initialServices);
  const [disputes, setDisputes] = useState(initialDisputes);
  const [profiles, setProfiles] = useState(initialProfiles);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const moderateService = async (id: string, approve: boolean) => {
    setFeedback(null);
    const nextStatus = approve ? "active" : "rejected";
    if (!isPreview) {
      const supabase = createClient();
      const { error } = await supabase
        .from("services")
        .update({
          status: nextStatus,
          rejection_reason: approve ? null : rejectNotes[id]?.trim() || "بحاجة لمراجعة الوصف",
        })
        .eq("id", id);
      if (error) {
        setFeedback(`خطأ: ${error.message}`);
        return;
      }
    }
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    setFeedback(approve ? "تم نشر الخدمة." : "تم رفض الخدمة مع إرسال السبب.");
  };

  const resolveDispute = async (
    disputeId: string,
    orderId: string,
    releaseToSeller: boolean
  ) => {
    setFeedback(null);
    if (!isPreview) {
      const supabase = createClient();
      const { error } = releaseToSeller
        ? await supabase.rpc("release_order_escrow", { p_order_id: orderId })
        : await supabase.rpc("refund_order_escrow", {
            p_order_id: orderId,
            p_note: "حسم النزاع واسترجاع المبلغ للمشتري",
          });
      if (error) {
        setFeedback(`خطأ: ${error.message}`);
        return;
      }
    }
    setDisputes((prev) =>
      prev.map((d) =>
        d.id === disputeId
          ? { ...d, status: releaseToSeller ? "resolved_release" : "resolved_refund" }
          : d
      )
    );
    setFeedback(
      releaseToSeller
        ? "تم حسم النزاع وتحرير الضمان للبائع."
        : "تم حسم النزاع واسترجاع كامل المبلغ للمشتري."
    );
  };

  const toggleKyc = async (profileId: string, current: boolean) => {
    setFeedback(null);
    if (!isPreview) {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ is_kyc_verified: !current })
        .eq("id", profileId);
      if (error) {
        setFeedback(`خطأ: ${error.message}`);
        return;
      }
    }
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === profileId ? { ...p, is_kyc_verified: !current } : p
      )
    );
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className="rounded-2xl border border-[#ec6b2f]/30 bg-[#ec6b2f]/10 px-4 py-2.5 text-sm text-[#fdba74]"
        >
          {feedback}
        </div>
      )}

      {/* Service Moderation Queue */}
      <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
        <h2 className="mb-4 text-lg font-bold text-white">
          مراجعة الخدمات الجديدة ({services.filter((s) => s.status === "pending_review").length} معلّقة)
        </h2>
        {services.length === 0 ? (
          <p className="py-6 text-sm text-[#a1a1a1]">لا توجد خدمات بانتظار المراجعة.</p>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {services.map((svc) => (
              <div key={svc.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-white">{svc.title}</p>
                    <p className="text-xs text-[#a1a1a1]">
                      البائع: {svc.seller_name} • {svc.governorate} •{" "}
                      {format(svc.price_iqd)}
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-[#d4d4d4]">
                    {svc.status}
                  </span>
                </div>
                {svc.status === "pending_review" && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={rejectNotes[svc.id] ?? ""}
                      onChange={(e) =>
                        setRejectNotes((prev) => ({ ...prev, [svc.id]: e.target.value }))
                      }
                      placeholder="سبب الرفض (إن وجد)..."
                      className="h-9 flex-1 rounded-full border border-white/15 bg-white/[0.04] px-4 text-xs text-white outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => moderateService(svc.id, true)}
                        className="brand-pill inline-flex h-9 items-center gap-1 rounded-full px-4 text-xs font-bold"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        اعتماد
                      </button>
                      <button
                        type="button"
                        onClick={() => moderateService(svc.id, false)}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-4 text-xs font-bold text-red-300"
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

      {/* Disputes Queue */}
      <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <ShieldAlert className="h-5 w-5 text-[#ec6b2f]" aria-hidden="true" />
          النزاعات المفتوحة ({disputes.filter((d) => d.status === "open").length})
        </h2>
        {disputes.length === 0 ? (
          <p className="py-6 text-sm text-[#a1a1a1]">لا توجد نزاعات حالياً.</p>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {disputes.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-bold text-white">
                    طلب #{d.order_id.slice(0, 8)} • {format(d.total_price_iqd)}
                  </p>
                  <p className="mt-1 text-xs text-[#a1a1a1]">{d.reason}</p>
                </div>
                {d.status === "open" ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => resolveDispute(d.id, d.order_id, true)}
                      className="brand-pill h-9 rounded-full px-4 text-xs font-bold"
                    >
                      تحرير للبائع
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveDispute(d.id, d.order_id, false)}
                      className="h-9 rounded-full border border-red-500/30 bg-red-500/10 px-4 text-xs font-bold text-red-300"
                    >
                      استرجاع للمشتري
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-emerald-300">{d.status}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* KYC Verification Toggle */}
      <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
        <h2 className="mb-4 text-lg font-bold text-white">توثيق هوية المستخدمين (KYC)</h2>
        <div className="divide-y divide-white/[0.08]">
          {profiles.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                  {p.full_name || "مستخدم"}
                  {p.is_kyc_verified && (
                    <BadgeCheck className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                  )}
                </p>
                <p className="text-xs text-[#a1a1a1]">
                  {p.governorate} • {p.completed_orders_count} طلب مكتمل
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleKyc(p.id, p.is_kyc_verified)}
                className={`h-9 rounded-full px-4 text-xs font-bold transition ${
                  p.is_kyc_verified
                    ? "border border-white/15 bg-white/5 text-[#d4d4d4] hover:bg-white/10"
                    : "brand-pill"
                }`}
              >
                {p.is_kyc_verified ? "إلغاء التوثيق" : "توثيق الهوية"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
