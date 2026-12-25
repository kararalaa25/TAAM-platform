"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  CreditCard,
  LayoutGrid,
  Package,
  Pause,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Star,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import type { WalletTransfer } from "@/lib/wallet";
import { AdminTransfersQueue } from "./AdminTransfersQueue";
import { useCurrency } from "./CurrencyProvider";

export interface AdminStats {
  platform_balance_iqd: number;
  users_count: number;
  active_services_count: number;
  pending_services_count: number;
  pending_transfers_count: number;
  open_disputes_count: number;
  orders_count: number;
}

export interface AdminServiceFullRow {
  id: string;
  title: string;
  price_iqd: number;
  governorate: string;
  status: string;
  is_featured: boolean;
  orders_count: number;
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
  role: string;
  governorate: string;
  is_kyc_verified: boolean;
  rating_avg: number;
  completed_orders_count: number;
}

export interface AdminOrderRow {
  id: string;
  status: string;
  total_price_iqd: number;
  platform_fee_iqd: number;
  created_at: string;
  service_title: string;
  buyer_name: string;
  seller_name: string;
}

export interface PlatformSettingsRow {
  platform_fee_percent: number;
  min_transfer_iqd: number;
  iqd_per_usd: number;
  auto_release_hours: number;
  payout_hold_days: number;
}

type AdminTab =
  | "overview"
  | "transfers"
  | "services"
  | "orders"
  | "disputes"
  | "users"
  | "settings";

const SERVICE_STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  pending_review: "قيد المراجعة",
  active: "نشطة",
  paused: "متوقفة",
  rejected: "مرفوضة",
};

export function AdminDashboard({
  stats,
  initialTransfers,
  initialServices,
  initialOrders,
  initialDisputes,
  initialProfiles,
  initialSettings,
  isPreview,
}: {
  stats: AdminStats;
  initialTransfers: WalletTransfer[];
  initialServices: AdminServiceFullRow[];
  initialOrders: AdminOrderRow[];
  initialDisputes: AdminDisputeRow[];
  initialProfiles: AdminProfileRow[];
  initialSettings: PlatformSettingsRow;
  isPreview: boolean;
}) {
  const { format } = useCurrency();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [services, setServices] = useState(initialServices);
  const [disputes, setDisputes] = useState(initialDisputes);
  const [profiles, setProfiles] = useState(initialProfiles);
  const [settings, setSettings] = useState(initialSettings);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [serviceFilter, setServiceFilter] = useState<"all" | "pending_review" | "active">("all");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: "overview", label: "نظرة عامة", icon: LayoutGrid },
    { id: "transfers", label: "المدفوعات", icon: CreditCard, badge: stats.pending_transfers_count },
    { id: "services", label: "الخدمات", icon: Package, badge: services.filter((s) => s.status === "pending_review").length },
    { id: "orders", label: "الطلبات", icon: ShoppingBag },
    { id: "disputes", label: "النزاعات", icon: ShieldAlert, badge: disputes.filter((d) => d.status === "open").length },
    { id: "users", label: "المستخدمون", icon: Users },
    { id: "settings", label: "الإعدادات", icon: Settings },
  ];

  const notify = (type: "ok" | "err", text: string) => setFeedback({ type, text });

  const moderateService = async (id: string, nextStatus: "active" | "rejected" | "paused") => {
    setFeedback(null);
    if (!isPreview) {
      const supabase = createClient();
      const { error } = await supabase
        .from("services")
        .update({
          status: nextStatus,
          rejection_reason:
            nextStatus === "rejected"
              ? rejectNotes[id]?.trim() || "بحاجة لمراجعة الوصف"
              : null,
        })
        .eq("id", id);
      if (error) return notify("err", error.message);
    }
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    notify("ok", nextStatus === "active" ? "تم نشر الخدمة." : nextStatus === "paused" ? "تم إيقاف الخدمة مؤقتاً." : "تم رفض الخدمة.");
  };

  const toggleFeatured = async (id: string, current: boolean) => {
    setFeedback(null);
    if (!isPreview) {
      const supabase = createClient();
      const { error } = await supabase
        .from("services")
        .update({ is_featured: !current })
        .eq("id", id);
      if (error) return notify("err", error.message);
    }
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, is_featured: !current } : s))
    );
  };

  const deleteService = async (id: string) => {
    setFeedback(null);
    if (!isPreview) {
      const supabase = createClient();
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) return notify("err", error.message);
    }
    setServices((prev) => prev.filter((s) => s.id !== id));
    notify("ok", "تم حذف الخدمة.");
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
      if (error) return notify("err", error.message);
    }
    setDisputes((prev) =>
      prev.map((d) =>
        d.id === disputeId
          ? { ...d, status: releaseToSeller ? "resolved_release" : "resolved_refund" }
          : d
      )
    );
    notify("ok", releaseToSeller ? "تم تحرير الضمان للبائع." : "تم استرجاع المبلغ للمشتري.");
  };

  const toggleKyc = async (profileId: string, current: boolean) => {
    setFeedback(null);
    if (!isPreview) {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ is_kyc_verified: !current })
        .eq("id", profileId);
      if (error) return notify("err", error.message);
    }
    setProfiles((prev) =>
      prev.map((p) => (p.id === profileId ? { ...p, is_kyc_verified: !current } : p))
    );
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (isPreview) return notify("ok", "تم حفظ الإعدادات محلياً (وضع المعاينة).");

    setSavingSettings(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("platform_settings")
        .update({
          platform_fee_percent: Number(settings.platform_fee_percent),
          min_transfer_iqd: Number(settings.min_transfer_iqd),
          iqd_per_usd: Number(settings.iqd_per_usd),
          auto_release_hours: Number(settings.auto_release_hours),
          payout_hold_days: Number(settings.payout_hold_days),
        })
        .eq("id", 1);
      if (error) return notify("err", error.message);
      notify("ok", "تم تحديث إعدادات المنصة بنجاح.");
    } finally {
      setSavingSettings(false);
    }
  };

  const visibleServices = services.filter((s) =>
    serviceFilter === "all" ? true : s.status === serviceFilter
  );

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "أرباح المنصة", value: format(stats.platform_balance_iqd), icon: Wallet, accent: true },
          { label: "الخدمات النشطة", value: String(stats.active_services_count), icon: Package },
          { label: "بانتظار المراجعة", value: String(services.filter((s) => s.status === "pending_review").length), icon: Package },
          { label: "تحويلات معلقة", value: String(stats.pending_transfers_count), icon: CreditCard },
          { label: "نزاعات مفتوحة", value: String(disputes.filter((d) => d.status === "open").length), icon: ShieldAlert },
          { label: "المستخدمون", value: String(stats.users_count), icon: Users },
        ].map(({ label, value, icon: Icon, accent }) => (
          <div
            key={label}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>{label}</span>
              <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            </div>
            <p
              className={`mt-2 text-xl font-black tabular-nums ${
                accent ? "text-[var(--accent)]" : "text-[var(--text)]"
              }`}
            >
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1.5 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
        role="tablist"
        aria-label="أقسام لوحة الإدارة"
      >
        {tabs.map(({ id, label, icon: Icon, badge }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(id);
                setFeedback(null);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
                active
                  ? "brand-pill shadow-sm"
                  : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
              {badge !== undefined && badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-[var(--accent-soft)] text-[var(--accent)]"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === "err"
              ? "border-red-500/30 bg-red-500/10 text-red-500"
              : "border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--text)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Overview */}
      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="mb-3 text-base font-bold text-[var(--text)]">مهام تحتاج إجراء</h2>
            <div className="space-y-2.5 text-sm">
              <button
                type="button"
                onClick={() => setTab("transfers")}
                className="flex w-full items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-glass)] px-4 py-3 transition hover:border-[var(--accent-ring)]"
              >
                <span className="text-[var(--text)]">طلبات إيداع وسحب معلقة</span>
                <span className="font-black text-[var(--accent)]">{stats.pending_transfers_count}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setServiceFilter("pending_review");
                  setTab("services");
                }}
                className="flex w-full items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-glass)] px-4 py-3 transition hover:border-[var(--accent-ring)]"
              >
                <span className="text-[var(--text)]">خدمات بانتظار المراجعة</span>
                <span className="font-black text-[var(--accent)]">
                  {services.filter((s) => s.status === "pending_review").length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab("disputes")}
                className="flex w-full items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-glass)] px-4 py-3 transition hover:border-[var(--accent-ring)]"
              >
                <span className="text-[var(--text)]">نزاعات مفتوحة</span>
                <span className="font-black text-[var(--accent)]">
                  {disputes.filter((d) => d.status === "open").length}
                </span>
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="mb-3 text-base font-bold text-[var(--text)]">إعدادات المنصة الحالية</h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">عمولة البائع</dt>
                <dd className="font-bold text-[var(--text)]">{settings.platform_fee_percent}%</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">الحد الأدنى للإيداع والسحب</dt>
                <dd className="font-bold text-[var(--text)]">{format(settings.min_transfer_iqd)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">سعر الدولار المرجعي</dt>
                <dd className="font-bold text-[var(--text)]">{settings.iqd_per_usd.toLocaleString("en-US")} د.ع</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">الإكمال التلقائي بعد التسليم</dt>
                <dd className="font-bold text-[var(--text)]">{settings.auto_release_hours} ساعة</dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={() => setTab("settings")}
              className="mt-4 inline-flex h-9 items-center rounded-full border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent-ring)]"
            >
              تعديل الإعدادات
            </button>
          </section>
        </div>
      )}

      {/* Transfers */}
      {tab === "transfers" && (
        <AdminTransfersQueue initialTransfers={initialTransfers} isPreview={isPreview} />
      )}

      {/* All Services */}
      {tab === "services" && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[var(--text)]">
              إدارة الخدمات ({visibleServices.length})
            </h2>
            <div className="flex gap-1.5">
              {(["all", "pending_review", "active"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setServiceFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    serviceFilter === f
                      ? "brand-pill"
                      : "border border-[var(--border)] text-[var(--text-muted)]"
                  }`}
                >
                  {f === "all" ? "الكل" : f === "pending_review" ? "قيد المراجعة" : "النشطة"}
                </button>
              ))}
            </div>
          </div>

          {visibleServices.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">لا توجد خدمات.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {visibleServices.map((svc) => (
                <div key={svc.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[var(--text)]">{svc.title}</p>
                        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-soft)]">
                          {SERVICE_STATUS_LABELS[svc.status] ?? svc.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {svc.seller_name} • {svc.governorate} • {format(svc.price_iqd)} • {svc.orders_count} طلب
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFeatured(svc.id, svc.is_featured)}
                        className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold ${
                          svc.is_featured
                            ? "border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border)] text-[var(--text-muted)]"
                        }`}
                      >
                        <Star className={`h-3 w-3 ${svc.is_featured ? "fill-current" : ""}`} aria-hidden="true" />
                        {svc.is_featured ? "مميزة" : "تمييز"}
                      </button>

                      {svc.status === "active" && (
                        <button
                          type="button"
                          onClick={() => moderateService(svc.id, "paused")}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border)] px-3 text-xs text-[var(--text)]"
                        >
                          <Pause className="h-3 w-3" aria-hidden="true" />
                          إيقاف
                        </button>
                      )}

                      {svc.status !== "active" && (
                        <button
                          type="button"
                          onClick={() => moderateService(svc.id, "active")}
                          className="brand-pill inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-xs font-bold"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          اعتماد
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => deleteService(svc.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-3 text-xs font-semibold text-red-500"
                        title="حذف الخدمة"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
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
                        className="h-9 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => moderateService(svc.id, "rejected")}
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-4 text-xs font-bold text-red-500"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        رفض
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Orders Monitor */}
      {tab === "orders" && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="mb-4 text-lg font-bold text-[var(--text)]">
            جميع الطلبات ({initialOrders.length})
          </h2>
          {initialOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">لا توجد طلبات مسجلة بعد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-start text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                  <tr>
                    <th className="py-3 text-start font-semibold">الخدمة</th>
                    <th className="py-3 text-start font-semibold">المشتري</th>
                    <th className="py-3 text-start font-semibold">البائع</th>
                    <th className="py-3 text-start font-semibold">الحالة</th>
                    <th className="py-3 text-start font-semibold">الإجمالي</th>
                    <th className="py-3 text-start font-semibold">العمولة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {initialOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-3 font-semibold text-[var(--text)]">
                        <Link href={`/orders/${ord.id}`} className="hover:text-[var(--accent)]">
                          {ord.service_title}
                        </Link>
                      </td>
                      <td className="py-3 text-[var(--text-soft)]">{ord.buyer_name}</td>
                      <td className="py-3 text-[var(--text-soft)]">{ord.seller_name}</td>
                      <td className="py-3 text-xs text-[var(--text-muted)]">
                        {ORDER_STATUS_LABELS[ord.status] ?? ord.status}
                      </td>
                      <td className="py-3 font-bold tabular-nums text-[var(--text)]">{format(ord.total_price_iqd)}</td>
                      <td className="py-3 font-semibold tabular-nums text-[var(--accent)]">{format(ord.platform_fee_iqd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Disputes */}
      {tab === "disputes" && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="mb-4 text-lg font-bold text-[var(--text)]">النزاعات ({disputes.length})</h2>
          {disputes.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">لا توجد نزاعات حالياً.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {disputes.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                  <div>
                    <Link href={`/orders/${d.order_id}`} className="text-sm font-bold text-[var(--text)] hover:text-[var(--accent)]">
                      طلب #{d.order_id.slice(0, 8)} • {format(d.total_price_iqd)}
                    </Link>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{d.reason}</p>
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
                        className="h-9 rounded-full border border-red-500/30 bg-red-500/10 px-4 text-xs font-bold text-red-500"
                      >
                        استرجاع للمشتري
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-500">{d.status}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Users & KYC */}
      {tab === "users" && (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="mb-4 text-lg font-bold text-[var(--text)]">المستخدمون والتوثيق ({profiles.length})</h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {profiles.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                <div>
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[var(--text)]">
                    <Link href={`/u/${p.id}`} className="hover:text-[var(--accent)]">
                      {p.full_name || "مستخدم"}
                    </Link>
                    {p.is_kyc_verified && (
                      <BadgeCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    )}
                    {p.role === "admin" && (
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        Admin
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {p.governorate} • {p.completed_orders_count} طلب • تقييم {Number(p.rating_avg || 0).toFixed(1)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleKyc(p.id, p.is_kyc_verified)}
                  className={`h-9 rounded-full px-4 text-xs font-bold transition ${
                    p.is_kyc_verified
                      ? "border border-[var(--border)] text-[var(--text-soft)] hover:bg-[var(--surface-elevated)]"
                      : "brand-pill"
                  }`}
                >
                  {p.is_kyc_verified ? "إلغاء التوثيق" : "توثيق الهوية"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Platform Settings */}
      {tab === "settings" && (
        <form
          onSubmit={saveSettings}
          className="max-w-2xl space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2 className="text-lg font-bold text-[var(--text)]">إعدادات المنصة</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]">
                عمولة البائع (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                dir="ltr"
                value={settings.platform_fee_percent}
                onChange={(e) => setSettings({ ...settings, platform_fee_percent: Number(e.target.value) })}
                className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]">
                الحد الأدنى للإيداع والسحب (د.ع)
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                dir="ltr"
                value={settings.min_transfer_iqd}
                onChange={(e) => setSettings({ ...settings, min_transfer_iqd: Number(e.target.value) })}
                className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]">
                سعر الدولار (د.ع)
              </label>
              <input
                type="number"
                min={1000}
                dir="ltr"
                value={settings.iqd_per_usd}
                onChange={(e) => setSettings({ ...settings, iqd_per_usd: Number(e.target.value) })}
                className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]">
                الإكمال التلقائي (ساعة)
              </label>
              <input
                type="number"
                min={1}
                dir="ltr"
                value={settings.auto_release_hours}
                onChange={(e) => setSettings({ ...settings, auto_release_hours: Number(e.target.value) })}
                className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="brand-pill h-11 rounded-full px-7 text-sm font-bold disabled:opacity-60"
          >
            {savingSettings ? "جارٍ الحفظ..." : "حفظ الإعدادات"}
          </button>
        </form>
      )}
    </div>
  );
}
