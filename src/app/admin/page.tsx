import { redirect } from "next/navigation";
import {
  AdminOperations,
  type AdminDisputeRow,
  type AdminProfileRow,
  type AdminServiceRow,
} from "@/components/marketplace/AdminOperations";
import { AdminTransfersQueue } from "@/components/marketplace/AdminTransfersQueue";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { PREVIEW_TRANSFERS, type WalletTransfer } from "@/lib/wallet";

const PREVIEW_ADMIN_SERVICES: AdminServiceRow[] = [
  {
    id: "adm-svc-1",
    title: "كتابة خطة محتوى شهرية لمتاجر إنستغرام في العراق",
    price_iqd: 30000,
    governorate: "بغداد",
    status: "pending_review",
    seller_name: "نور الهدى جاسم",
  },
];

const PREVIEW_ADMIN_DISPUTES: AdminDisputeRow[] = [
  {
    id: "adm-dsp-1",
    order_id: "preview-order-1",
    reason: "التسليم لا يطابق الألوان المحددة في متطلبات الطلب.",
    status: "open",
    total_price_iqd: 40000,
  },
];

const PREVIEW_ADMIN_PROFILES: AdminProfileRow[] = [
  {
    id: "seller-1",
    full_name: "زينب العبيدي",
    governorate: "بغداد",
    is_kyc_verified: true,
    completed_orders_count: 58,
  },
  {
    id: "seller-4",
    full_name: "سجاد الموسوي",
    governorate: "النجف",
    is_kyc_verified: false,
    completed_orders_count: 37,
  },
];

export default async function AdminPage() {
  let transfers: WalletTransfer[] = PREVIEW_TRANSFERS;
  let services: AdminServiceRow[] = PREVIEW_ADMIN_SERVICES;
  let disputes: AdminDisputeRow[] = PREVIEW_ADMIN_DISPUTES;
  let profiles: AdminProfileRow[] = PREVIEW_ADMIN_PROFILES;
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
    const [trRes, svcRes, dspRes, profRes] = await Promise.all([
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
          "id, title, price_iqd, governorate, status, seller:profiles(full_name)"
        )
        .in("status", ["pending_review", "rejected"])
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("disputes")
        .select("id, order_id, reason, status, order:orders(total_price_iqd)")
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("profiles")
        .select("id, full_name, governorate, is_kyc_verified, completed_orders_count")
        .order("completed_orders_count", { ascending: false })
        .limit(40),
    ]);

    transfers = (trRes.data ?? []) as unknown as WalletTransfer[];
    services = (svcRes.data ?? []).map((s) => ({
      id: s.id as string,
      title: s.title as string,
      price_iqd: Number(s.price_iqd),
      governorate: s.governorate as string,
      status: s.status as string,
      seller_name: (s.seller as { full_name?: string } | null)?.full_name ?? "بائع",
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
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-6 py-10 sm:px-8">
      <div>
        <span className="inline-flex items-center rounded-full bg-[#ec6b2f]/10 px-3 py-1 text-xs font-semibold text-[#ec6b2f] ring-1 ring-[#ec6b2f]/20">
          لوحة الإدارة
        </span>
        <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
          المدفوعات، مراجعة الخدمات، النزاعات والتوثيق
        </h1>
        <p className="mt-1.5 text-sm text-[#a1a1a1]">
          إدارة عمليات المنصة الكاملة{isPreview ? " (وضع المعاينة المحلية)" : ""}.
        </p>
      </div>

      <AdminTransfersQueue
        initialTransfers={transfers}
        isPreview={isPreview}
      />

      <AdminOperations
        initialServices={services}
        initialDisputes={disputes}
        initialProfiles={profiles}
        isPreview={isPreview}
      />
    </div>
  );
}
