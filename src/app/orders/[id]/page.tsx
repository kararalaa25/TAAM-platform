import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { OrderWorkspace } from "@/components/marketplace/OrderWorkspace";
import {
  PREVIEW_DELIVERABLES,
  PREVIEW_MESSAGES,
  PREVIEW_ORDER,
  type OrderDeliverable,
  type OrderDetail,
  type OrderMessage,
} from "@/lib/orders";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let order: OrderDetail = PREVIEW_ORDER;
  let messages: OrderMessage[] = PREVIEW_MESSAGES;
  let deliverables: OrderDeliverable[] = PREVIEW_DELIVERABLES;
  let currentUserId = "buyer-preview";
  let viewerRole: "buyer" | "seller" | "admin" = "buyer";
  let isPreview = true;

  if (isSupabaseServerConfigured() && !id.startsWith("preview-")) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect(`/login?next=/orders/${id}`);
    }

    const [orderRes, msgRes, delivRes, profileRes] = await Promise.all([
      supabase
        .from("orders")
        .select(
          `
          *,
          service:services(id, title, governorate),
          buyer:profiles!orders_buyer_id_fkey(full_name),
          seller:profiles!orders_seller_id_fkey(full_name, is_kyc_verified)
        `
        )
        .eq("id", id)
        .single(),
      supabase
        .from("order_messages")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: true }),
      supabase
        .from("order_deliverables")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: true }),
      supabase.from("profiles").select("role").eq("id", user.id).single(),
    ]);

    if (orderRes.error || !orderRes.data) {
      notFound();
    }

    order = orderRes.data as unknown as OrderDetail;
    messages = (msgRes.data ?? []) as OrderMessage[];
    deliverables = (delivRes.data ?? []) as OrderDeliverable[];
    currentUserId = user.id;
    isPreview = false;

    if (profileRes.data?.role === "admin") {
      viewerRole = "admin";
    } else if (order.seller_id === user.id) {
      viewerRole = "seller";
    } else {
      viewerRole = "buyer";
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-8 sm:px-8">
      <nav
        className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-[#a1a1a1]"
        aria-label="مسار التنقل"
      >
        <Link href="/" className="hover:text-white">
          الرئيسية
        </Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/wallet" className="hover:text-white">
          المحفظة والطلبات
        </Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-[#ec6b2f]">طلب #{order.id.slice(0, 8)}</span>
      </nav>

      <div className="mb-6">
        <h1 className="text-2xl font-black text-white sm:text-3xl">
          {order.service?.title ?? "تفاصيل الطلب"}
        </h1>
        <p className="mt-1.5 text-xs text-[#a1a1a1]">
          رقم الطلب: <span dir="ltr">{order.id}</span>
          {isPreview ? " • وضع المعاينة المحلية التفاعلية" : ""}
        </p>
      </div>

      <OrderWorkspace
        initialOrder={order}
        initialMessages={messages}
        initialDeliverables={deliverables}
        currentUserId={currentUserId}
        viewerRole={viewerRole}
        isPreview={isPreview}
      />
    </div>
  );
}
