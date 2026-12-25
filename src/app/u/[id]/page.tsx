import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Briefcase,
  ChevronLeft,
  MapPin,
  Star,
} from "lucide-react";
import { ServiceCard } from "@/components/marketplace/ServiceCard";
import { PREVIEW_REVIEWS, PREVIEW_SERVICES } from "@/lib/mock-data";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { SellerProfile, ServiceItem, ServiceReview } from "@/lib/types";

export default async function SellerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let seller: SellerProfile | null = null;
  let services: ServiceItem[] = [];
  let reviews: ServiceReview[] = [];

  if (!isSupabaseServerConfigured() || id.startsWith("seller-")) {
    const match = PREVIEW_SERVICES.find(
      (s) => s.seller?.id === id || s.seller?.username === id
    );
    seller = match?.seller ?? null;
    services = PREVIEW_SERVICES.filter((s) => s.seller_id === seller?.id);
    reviews = seller ? PREVIEW_REVIEWS : [];
  } else {
    const supabase = await createServerSupabaseClient();
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    const profileQuery = supabase
      .from("profiles")
      .select(
        "id, full_name, username, bio, avatar_url, governorate, is_kyc_verified, rating_avg, rating_count, completed_orders_count"
      );

    const { data: profileData } = isUuid
      ? await profileQuery.eq("id", id).single()
      : await profileQuery.eq("username", id).single();

    if (profileData) {
      seller = profileData as SellerProfile;
      const [svcRes, revRes] = await Promise.all([
        supabase
          .from("services")
          .select(
            `
            id, seller_id, category_id, title, description, buyer_instructions,
            price_iqd, delivery_days, governorate, thumbnail_url, gallery_urls,
            extras, is_featured, orders_count, rating_avg, rating_count,
            category:categories(id, slug, name_ar, icon, sort_order),
            seller:profiles(id, full_name, username, bio, avatar_url, governorate, is_kyc_verified, rating_avg, rating_count, completed_orders_count)
          `
          )
          .eq("seller_id", seller.id)
          .eq("status", "active")
          .order("orders_count", { ascending: false }),
        supabase
          .from("reviews")
          .select(
            `
            id, quality_score, communication_score, ontime_score,
            rating_avg, comment, seller_reply, created_at,
            buyer:profiles!reviews_buyer_id_fkey(full_name, governorate)
          `
          )
          .eq("seller_id", seller.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      services = (svcRes.data ?? []) as unknown as ServiceItem[];
      reviews = (revRes.data ?? []) as unknown as ServiceReview[];
    }
  }

  if (!seller) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-8 sm:px-8">
      <nav
        className="mb-6 flex items-center gap-1.5 text-xs text-[#a1a1a1]"
        aria-label="مسار التنقل"
      >
        <Link href="/" className="hover:text-white">
          الرئيسية
        </Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/services" className="hover:text-white">
          المستقلون
        </Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-[#ec6b2f]">{seller.full_name || "مستقل"}</span>
      </nav>

      {/* Profile Hero Card */}
      <section className="rounded-[2rem] border border-white/10 bg-[#171717] p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-[#ec6b2f]/15 text-3xl font-black text-[#ec6b2f] ring-1 ring-[#ec6b2f]/25">
              {(seller.full_name || "م").slice(0, 1)}
            </span>
            <div>
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-black text-white sm:text-3xl">
                {seller.full_name || "مستقل على تَمّ"}
                {seller.is_kyc_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ec6b2f]/15 px-2.5 py-0.5 text-xs font-semibold text-[#ec6b2f]">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    هوية موثقة
                  </span>
                )}
              </h1>
              {seller.username && (
                <p dir="ltr" className="mt-0.5 text-xs text-[#a1a1a1]">
                  @{seller.username}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#a1a1a1]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                  {seller.governorate}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                  {seller.completed_orders_count} طلب مكتمل
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-[#ec6b2f] text-[#ec6b2f]" aria-hidden="true" />
                  <strong className="text-white">
                    {Number(seller.rating_avg || 0).toFixed(1)}
                  </strong>
                  <span>({seller.rating_count} تقييم)</span>
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/requests"
            className="brand-pill inline-flex h-11 shrink-0 items-center justify-center rounded-full px-6 text-sm font-bold"
          >
            اطلب خدمة مخصصة
          </Link>
        </div>

        {seller.bio && (
          <p className="mt-6 max-w-3xl border-t border-white/[0.08] pt-5 text-sm leading-7 text-[#d4d4d4]">
            {seller.bio}
          </p>
        )}
      </section>

      {/* Active Services */}
      <section className="mt-10">
        <h2 className="mb-5 text-xl font-black text-white">
          الخدمات المنشورة ({services.length})
        </h2>
        {services.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/15 bg-[#171717] p-10 text-center text-sm text-[#a1a1a1]">
            لا توجد خدمات نشطة لهذا البائع حالياً.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {services.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        )}
      </section>

      {/* Reviews */}
      <section className="mt-10 rounded-3xl border border-white/10 bg-[#171717] p-6">
        <h2 className="mb-4 text-xl font-black text-white">
          تقييمات العملاء ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#a1a1a1]">لا توجد تقييمات بعد.</p>
        ) : (
          <div className="divide-y divide-white/[0.08]">
            {reviews.map((rev) => (
              <article key={rev.id} className="py-5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <p className="font-bold text-white">
                      {rev.buyer?.full_name ?? "مشتري"}
                    </p>
                    <p className="text-xs text-[#a1a1a1]">
                      {rev.buyer?.governorate ?? "العراق"}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ec6b2f]/15 px-2.5 py-1 text-xs font-bold text-[#ec6b2f]">
                    <Star className="h-3.5 w-3.5 fill-[#ec6b2f]" aria-hidden="true" />
                    {Number(rev.rating_avg).toFixed(1)}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-[#a1a1a1]">
                  <span>جودة العمل: {rev.quality_score}/5</span>
                  <span>التواصل: {rev.communication_score}/5</span>
                  <span>الالتزام بالموعد: {rev.ontime_score}/5</span>
                </div>
                {rev.comment && (
                  <p className="mt-2.5 text-sm leading-6 text-[#d4d4d4]">
                    {rev.comment}
                  </p>
                )}
                {rev.seller_reply && (
                  <div className="mt-3 rounded-2xl border-s-2 border-[#ec6b2f] bg-white/[0.03] p-3.5 text-sm text-[#d4d4d4]">
                    <p className="text-xs font-bold text-[#ec6b2f]">رد البائع:</p>
                    <p className="mt-1">{rev.seller_reply}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
