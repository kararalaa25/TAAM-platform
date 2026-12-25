import Link from "next/link";
import { Filter, Search } from "lucide-react";
import { ServiceCard } from "@/components/marketplace/ServiceCard";
import { getCategories, getServices } from "@/lib/catalog";
import { IRAQI_GOVERNORATES } from "@/lib/constants";

interface ServicesPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    governorate?: string;
    maxPrice?: string;
    maxDays?: string;
  }>;
}

export default async function ServicesPage({
  searchParams,
}: ServicesPageProps) {
  const params = await searchParams;
  const maxPrice = params.maxPrice ? Number(params.maxPrice) : undefined;
  const maxDays = params.maxDays ? Number(params.maxDays) : undefined;

  const [categories, { services, isPreview }] = await Promise.all([
    getCategories(),
    getServices({
      q: params.q,
      category: params.category,
      governorate: params.governorate,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
      maxDays: Number.isFinite(maxDays) ? maxDays : undefined,
    }),
  ]);

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#ec6b2f]/10 px-3 py-1 text-xs font-semibold text-[#ec6b2f] ring-1 ring-[#ec6b2f]/20">
            الكتالوج
          </span>
          <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl">
            تصفح الخدمات
          </h1>
          <p className="mt-1.5 text-sm text-[#a1a1a1]">
            تم العثور على <strong className="text-white">{services.length}</strong>{" "}
            خدمة{isPreview ? " (وضع المعاينة المحلية)" : ""}
          </p>
        </div>

        {(params.q ||
          params.category ||
          params.governorate ||
          params.maxPrice ||
          params.maxDays) && (
          <Link
            href="/services"
            className="rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold text-[#d4d4d4] transition hover:bg-white/10 hover:text-white"
          >
            مسح الفلاتر
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Filters Sidebar */}
        <aside>
          <form
            action="/services"
            method="GET"
            className="sticky top-22 space-y-4 rounded-3xl border border-white/10 bg-[#171717] p-5"
          >
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 text-sm font-bold text-white">
              <Filter className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
              تصفية النتائج
            </div>

            <div>
              <label
                htmlFor="filter-q"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                كلمة البحث
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a1a1a1]"
                  aria-hidden="true"
                />
                <input
                  id="filter-q"
                  name="q"
                  type="search"
                  defaultValue={params.q ?? ""}
                  placeholder="ابحث عن خدمة..."
                  className="h-10 w-full rounded-full border border-white/15 bg-white/[0.04] pe-3 ps-9 text-sm text-white outline-none placeholder:text-[#a1a1a1] focus:border-[#ec6b2f]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                التصنيف
              </label>
              <select
                id="filter-category"
                name="category"
                defaultValue={params.category ?? ""}
                className="h-10 w-full rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none focus:border-[#ec6b2f]"
              >
                <option value="">جميع التصنيفات</option>
                {categories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.name_ar}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-gov"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                المحافظة
              </label>
              <select
                id="filter-gov"
                name="governorate"
                defaultValue={params.governorate ?? ""}
                className="h-10 w-full rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none focus:border-[#ec6b2f]"
              >
                <option value="">جميع المحافظات (18)</option>
                {IRAQI_GOVERNORATES.map((gov) => (
                  <option key={gov} value={gov}>
                    {gov}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-price"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                الحد الأقصى للسعر (د.ع)
              </label>
              <select
                id="filter-price"
                name="maxPrice"
                defaultValue={params.maxPrice ?? ""}
                className="h-10 w-full rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none focus:border-[#ec6b2f]"
              >
                <option value="">بدون حد</option>
                <option value="25000">حتى 25,000 د.ع</option>
                <option value="50000">حتى 50,000 د.ع</option>
                <option value="100000">حتى 100,000 د.ع</option>
                <option value="250000">حتى 250,000 د.ع</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-days"
                className="mb-1.5 block text-xs font-semibold text-[#d4d4d4]"
              >
                مدة التسليم
              </label>
              <select
                id="filter-days"
                name="maxDays"
                defaultValue={params.maxDays ?? ""}
                className="h-10 w-full rounded-full border border-white/15 bg-[#1f1f1f] px-3.5 text-sm text-white outline-none focus:border-[#ec6b2f]"
              >
                <option value="">أي مدة</option>
                <option value="1">يوم واحد</option>
                <option value="3">حتى 3 أيام</option>
                <option value="7">حتى أسبوع</option>
              </select>
            </div>

            <button
              type="submit"
              className="brand-pill h-10 w-full rounded-full text-sm font-bold"
            >
              تطبيق الفلاتر
            </button>
          </form>
        </aside>

        {/* Results Grid */}
        <div>
          {services.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-[#171717] p-12 text-center">
              <p className="text-base font-bold text-white">
                لا توجد خدمات مطابقة لخيارات البحث الحالية
              </p>
              <p className="mt-2 text-sm text-[#a1a1a1]">
                جرّب تقليل الفلاتر أو البحث بكلمة أخرى.
              </p>
              <Link
                href="/services"
                className="brand-pill mt-5 inline-flex h-10 items-center justify-center rounded-full px-6 text-sm font-bold"
              >
                عرض جميع الخدمات
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {services.map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
