import { redirect } from "next/navigation";
import {
  SellerDashboard,
  type DashboardOrder,
  type DashboardService,
} from "@/components/marketplace/SellerDashboard";
import { getCategories } from "@/lib/catalog";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const PREVIEW_SELLER_SERVICES: DashboardService[] = [
  {
    id: "preview-1",
    title: "تصميم هوية بصرية وشعار احترافي للمتاجر والشركات العراقية",
    price_iqd: 25000,
    delivery_days: 3,
    governorate: "بغداد",
    status: "active",
    rejection_reason: null,
    orders_count: 42,
  },
];

const PREVIEW_SELLER_ORDERS: DashboardOrder[] = [
  {
    id: "preview-order-1",
    status: "awaiting_requirements",
    total_price_iqd: 40000,
    seller_net_iqd: 34000,
    created_at: "2026-12-25T11:00:00Z",
    service_title: "تصميم هوية بصرية وشعار احترافي للمتاجر والشركات العراقية",
  },
];

export default async function DashboardPage() {
  const categories = await getCategories();
  let services: DashboardService[] = PREVIEW_SELLER_SERVICES;
  let orders: DashboardOrder[] = PREVIEW_SELLER_ORDERS;
  let sellerId = "seller-preview";
  let isPreview = true;

  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login?next=/dashboard");
    }

    sellerId = user.id;
    isPreview = false;

    const [svcRes, ordRes] = await Promise.all([
      supabase
        .from("services")
        .select(
          "id, title, price_iqd, delivery_days, governorate, status, rejection_reason, orders_count"
        )
        .eq("seller_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select(
          "id, status, total_price_iqd, seller_net_iqd, created_at, service:services(title)"
        )
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order("created_at", { ascending: false })
        .limit(25),
    ]);

    services = (svcRes.data ?? []) as DashboardService[];
    orders = (ordRes.data ?? []).map((row) => ({
      id: row.id as string,
      status: row.status as string,
      total_price_iqd: Number(row.total_price_iqd),
      seller_net_iqd: Number(row.seller_net_iqd),
      created_at: row.created_at as string,
      service_title:
        (row.service as { title?: string } | null)?.title ?? "خدمة",
    }));
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 sm:px-8">
      <div className="mb-8">
        <span className="inline-flex items-center rounded-full bg-[#ec6b2f]/10 px-3 py-1 text-xs font-semibold text-[#ec6b2f] ring-1 ring-[#ec6b2f]/20">
          لوحة البائع
        </span>
        <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
          إدارة الخدمات والطلبات
        </h1>
        <p className="mt-1.5 text-sm text-[#a1a1a1]">
          أضف خدماتك الجديدة، تابع حالة المراجعة، وأدر طلباتك الحالية
          {isPreview ? " (وضع المعاينة المحلية)" : ""}.
        </p>
      </div>

      <SellerDashboard
        categories={categories}
        initialServices={services}
        initialOrders={orders}
        sellerId={sellerId}
        isPreview={isPreview}
      />
    </div>
  );
}
