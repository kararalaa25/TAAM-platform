import { RequestsBoard } from "@/components/marketplace/RequestsBoard";
import { getCategories } from "@/lib/catalog";
import { PREVIEW_REQUESTS, type ServiceRequestItem } from "@/lib/requests";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export default async function RequestsPage() {
  const categories = await getCategories();
  let requests: ServiceRequestItem[] = PREVIEW_REQUESTS;
  let currentUserId: string | null = null;
  let isPreview = true;

  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    currentUserId = user?.id ?? null;

    const { data, error } = await supabase
      .from("service_requests")
      .select(
        `
        id, buyer_id, category_id, title, description, budget_iqd,
        delivery_days, governorate, status, offers_count, created_at,
        category:categories(id, slug, name_ar),
        buyer:profiles!service_requests_buyer_id_fkey(full_name)
      `
      )
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(40);

    if (!error && data) {
      isPreview = false;
      requests = data as unknown as ServiceRequestItem[];
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 sm:px-8">
      <div className="mb-8">
        <span className="inline-flex items-center rounded-full bg-[#ec6b2f]/10 px-3 py-1 text-xs font-semibold text-[#ec6b2f] ring-1 ring-[#ec6b2f]/20">
          طلبات الخدمات
        </span>
        <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
          اطلب ما تحتاجه واترك المستقلين يتنافسون
        </h1>
        <p className="mt-1.5 text-sm text-[#a1a1a1]">
          انشر مشروعك وميزانيتك بالدينار العراقي واستلم عروضاً مباشرة من
          مستقلين موثقين{isPreview ? " (وضع المعاينة المحلية)" : ""}.
        </p>
      </div>

      <RequestsBoard
        categories={categories}
        initialRequests={requests}
        currentUserId={currentUserId}
        isPreview={isPreview}
      />
    </div>
  );
}
