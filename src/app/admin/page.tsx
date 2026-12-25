import { redirect } from "next/navigation";
import {
  AdminDashboard,
  type AdminDisputeRow,
  type AdminOrderRow,
  type AdminProfileRow,
  type AdminServiceFullRow,
  type AdminStats,
  type PlatformSettingsRow,
} from "@/components/marketplace/AdminDashboard";
import {
  AUTO_RELEASE_HOURS,
  DEFAULT_IQD_PER_USD,
  MIN_TRANSFER_IQD,
  PLATFORM_FEE_PERCENT,
} from "@/lib/constants";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { PREVIEW_TRANSFERS, type WalletTransfer } from "@/lib/wallet";

const DEFAULT_SETTINGS: PlatformSettingsRow = {
  platform_fee_percent: PLATFORM_FEE_PERCENT,
  min_transfer_iqd: MIN_TRANSFER_IQD,
  iqd_per_usd: DEFAULT_IQD_PER_USD,
  auto_release_hours: AUTO_RELEASE_HOURS,
  payout_hold_days: 0,
};

export default async function AdminPage() {
  let stats: AdminStats = {
    platform_balance_iqd: 185000,
    users_count: 2,
    active_services_count: 1,
    pending_services_count: 1,
    pending_transfers_count: PREVIEW_TRANSFERS.length,
    open_disputes_count: 0,
    orders_count: 0,
  };
  let transfers: WalletTransfer[] = PREVIEW_TRANSFERS;
  let services: AdminServiceFullRow[] = [];
  let orders: AdminOrderRow[] = [];
  let disputes: AdminDisputeRow[] = [];
  let profiles: AdminProfileRow[] = [];
  let settings: PlatformSettingsRow = DEFAULT_SETTINGS;
  let isPreview = true;

  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login?next=/admin");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      redirect("/");
    }

    isPreview = false;
    const [trRes, svcRes, ordRes, dspRes, profRes, setRes, platWalletRes] =
      await Promise.all([
        supabase
          .from("wallet_transfers")
          .select(
            `
            id, user_id, transfer_type, method, amount_iqd, account_reference,
            receipt_r2_key, status, admin_note, created_at,
            user:profiles!wallet_transfers_user_id_fkey(full_name, phone)
          `
          )
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("services")
          .select(
            "id, title, price_iqd, governorate, status, is_featured, orders_count, seller:profiles(full_name)"
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("orders")
          .select(
            `
            id, status, total_price_iqd, platform_fee_iqd, created_at,
            service:services(title),
            buyer:profiles!orders_buyer_id_fkey(full_name),
            seller:profiles!orders_seller_id_fkey(full_name)
          `
          )
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("disputes")
          .select("id, order_id, reason, status, order:orders(total_price_iqd)")
          .order("created_at", { ascending: false })
          .limit(40),
        supabase
          .from("profiles")
          .select(
            "id, full_name, role, governorate, is_kyc_verified, rating_avg, completed_orders_count"
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("platform_settings").select("*").eq("id", 1).single(),
        supabase
          .from("wallets")
          .select("available_iqd")
          .eq("is_platform", true)
          .single(),
      ]);

    transfers = (trRes.data ?? []) as unknown as WalletTransfer[];
    services = (svcRes.data ?? []).map((s) => ({
      id: s.id as string,
      title: s.title as string,
      price_iqd: Number(s.price_iqd),
      governorate: s.governorate as string,
      status: s.status as string,
      is_featured: Boolean(s.is_featured),
      orders_count: Number(s.orders_count ?? 0),
      seller_name: (s.seller as { full_name?: string } | null)?.full_name ?? "بائع",
    }));
    orders = (ordRes.data ?? []).map((o) => ({
      id: o.id as string,
      status: o.status as string,
      total_price_iqd: Number(o.total_price_iqd),
      platform_fee_iqd: Number(o.platform_fee_iqd),
      created_at: o.created_at as string,
      service_title: (o.service as { title?: string } | null)?.title ?? "خدمة",
      buyer_name: (o.buyer as { full_name?: string } | null)?.full_name ?? "مشتري",
      seller_name: (o.seller as { full_name?: string } | null)?.full_name ?? "بائع",
    }));
    disputes = (dspRes.data ?? []).map((d) => ({
      id: d.id as string,
      order_id: d.order_id as string,
      reason: d.reason as string,
      status: d.status as string,
      total_price_iqd: Number(
        (d.order as { total_price_iqd?: number } | null)?.total_price_iqd ?? 0
      ),
    }));
    profiles = (profRes.data ?? []) as AdminProfileRow[];
    if (setRes.data) {
      settings = setRes.data as PlatformSettingsRow;
    }

    stats = {
      platform_balance_iqd: Number(platWalletRes.data?.available_iqd ?? 0),
      users_count: profiles.length,
      active_services_count: services.filter((s) => s.status === "active").length,
      pending_services_count: services.filter((s) => s.status === "pending_review").length,
      pending_transfers_count: transfers.filter((t) => t.status === "pending").length,
      open_disputes_count: disputes.filter((d) => d.status === "open").length,
      orders_count: orders.length,
    };
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-6 py-10 sm:px-8">
      <div>
        <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
          لوحة الإدارة الشاملة
        </span>
        <h1 className="mt-3 text-3xl font-black text-[var(--text)] sm:text-4xl">
          إدارة المنصة بالكامل
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          الأرباح، المدفوعات، الخدمات، الطلبات، النزاعات، توثيق المستخدمين، وإعدادات المنصة
          {isPreview ? " (وضع المعاينة المحلية)" : ""}.
        </p>
      </div>

      <AdminDashboard
        stats={stats}
        initialTransfers={transfers}
        initialServices={services}
        initialOrders={orders}
        initialDisputes={disputes}
        initialProfiles={profiles}
        initialSettings={settings}
        isPreview={isPreview}
      />
    </div>
  );
}
