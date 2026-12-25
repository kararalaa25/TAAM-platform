import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  ChevronLeft,
  Clock,
  MapPin,
  ShoppingBag,
  Star,
} from "lucide-react";
import { CategoryIcon } from "@/components/marketplace/CategoryIcon";
import { ServiceExtrasPicker } from "@/components/marketplace/ServiceExtrasPicker";
import { getServiceById } from "@/lib/catalog";

interface ServiceDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ServiceDetailPage({
  params,
}: ServiceDetailPageProps) {
  const { id } = await params;
  const { service, reviews } = await getServiceById(id);

  if (!service) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-8 sm:px-8">
      {/* Breadcrumb */}
      <nav
        className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[#a1a1a1]"
        aria-label="مسار التنقل"
      >
        <Link href="/" className="hover:text-white">
          الرئيسية
        </Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/services" className="hover:text-white">
          الخدمات
        </Link>
        {service.category && (
          <>
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <Link
              href={`/services?category=${service.category.slug}`}
              className="text-[#ec6b2f] hover:underline"
            >
              {service.category.name_ar}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* Main Column */}
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-black leading-snug text-white sm:text-3xl">
              {service.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-[#a1a1a1]">
              <span className="inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-[#ec6b2f] text-[#ec6b2f]" aria-hidden="true" />
                <strong className="text-white">
                  {Number(service.rating_avg || 0).toFixed(1)}
                </strong>
                <span>({service.rating_count} تقييم)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShoppingBag className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                {service.orders_count} طلب مكتمل
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                تسليم خلال {service.delivery_days} يوم
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                {service.governorate}
              </span>
            </div>
          </div>

          {/* Preview Banner */}
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#231914] via-[#1a1817] to-[#111111]">
            {service.thumbnail_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={service.thumbnail_url}
                alt={service.title}
                className="aspect-[16/9] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-3">
                <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ec6b2f]/15 text-[#ec6b2f] ring-1 ring-[#ec6b2f]/25">
                  <CategoryIcon
                    name={service.category?.icon ?? "Briefcase"}
                    className="h-8 w-8"
                  />
                </span>
                <span className="text-sm font-medium text-[#d4d4d4]">
                  {service.category?.name_ar ?? "خدمة رقمية"}
                </span>
              </div>
            )}
          </div>

          {/* Description */}
          <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
            <h2 className="text-lg font-bold text-white">وصف الخدمة</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#d4d4d4]">
              {service.description}
            </p>
            {service.buyer_instructions && (
              <div className="mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                <h3 className="text-sm font-bold text-white">
                  ماذا يحتاج البائع للبدء؟
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-[#a1a1a1]">
                  {service.buyer_instructions}
                </p>
              </div>
            )}
          </section>

          {/* 3-Axis Reviews */}
          <section className="rounded-3xl border border-white/10 bg-[#171717] p-6">
            <h2 className="text-lg font-bold text-white">
              تقييمات العملاء ({reviews.length})
            </h2>

            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-[#a1a1a1]">
                لا توجد تقييمات لهذه الخدمة بعد.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-white/[0.08]">
                {reviews.map((rev) => (
                  <article key={rev.id} className="py-5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-sm">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#ec6b2f]/15 font-bold text-[#ec6b2f]">
                          {(rev.buyer?.full_name ?? "م").slice(0, 1)}
                        </span>
                        <div>
                          <p className="font-bold text-white">
                            {rev.buyer?.full_name ?? "مشتري"}
                          </p>
                          <p className="text-xs text-[#a1a1a1]">
                            {rev.buyer?.governorate ?? "العراق"}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ec6b2f]/15 px-2.5 py-1 text-xs font-bold text-[#ec6b2f]">
                        <Star className="h-3.5 w-3.5 fill-[#ec6b2f] text-[#ec6b2f]" aria-hidden="true" />
                        {Number(rev.rating_avg).toFixed(1)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#a1a1a1]">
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
                        <p className="text-xs font-bold text-[#ec6b2f]">
                          رد البائع:
                        </p>
                        <p className="mt-1">{rev.seller_reply}</p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Sidebar */}
        <aside>
          <div className="space-y-5 lg:sticky lg:top-22">
            <ServiceExtrasPicker
              serviceId={service.id}
              basePriceIqd={service.price_iqd}
              baseDeliveryDays={service.delivery_days}
              extras={service.extras ?? []}
            />

            {/* Seller Card */}
            {service.seller && (
              <Link
                href={`/u/${service.seller.username || service.seller.id}`}
                className="block rounded-3xl border border-white/10 bg-[#171717] p-6 transition hover:border-[#ec6b2f]/40"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ec6b2f]/15 text-lg font-bold text-[#ec6b2f] ring-1 ring-[#ec6b2f]/25">
                    {service.seller.full_name.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-bold text-white">
                      <span className="truncate">{service.seller.full_name}</span>
                      {service.seller.is_kyc_verified && (
                        <BadgeCheck
                          className="h-4 w-4 shrink-0 text-[#ec6b2f]"
                          aria-label="هوية موثقة"
                        />
                      )}
                    </p>
                    <p className="text-xs text-[#a1a1a1]">
                      {service.seller.governorate} •{" "}
                      {service.seller.completed_orders_count} طلب مكتمل
                    </p>
                  </div>
                </div>
                {service.seller.bio && (
                  <p className="mt-3 text-sm leading-6 text-[#a1a1a1]">
                    {service.seller.bio}
                  </p>
                )}
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
