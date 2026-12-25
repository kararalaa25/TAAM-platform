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
          <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
            الكتالوج
          </span>
          <h1 className="mt-3 text-3xl font-black text-[var(--text)] sm:text-4xl">
            تصفح الخدمات
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            تم العثور على{" "}
            <strong className="text-[var(--text)]">{services.length}</strong>{" "}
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
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-semibold text-[var(--text-soft)] transition hover:text-[var(--text)]"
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
            className="sticky top-22 space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs"
          >
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3 text-sm font-bold text-[var(--text)]">
              <Filter className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              تصفية النتائج
            </div>

            <div>
              <label
                htmlFor="filter-q"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
              >
                كلمة البحث
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="filter-q"
                  name="q"
                  type="search"
                  defaultValue={params.q ?? ""}
                  placeholder="ابحث عن خدمة..."
                  className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] pe-3 ps-9 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
              >
                التصنيف
              </label>
              <select
                id="filter-category"
                name="category"
                defaultValue={params.category ?? ""}
                className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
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
                className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
              >
                المحافظة
              </label>
              <select
                id="filter-gov"
                name="governorate"
                defaultValue={params.governorate ?? ""}
                className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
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
                className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
              >
                الحد الأقصى للسعر (د.ع)
              </label>
              <select
                id="filter-price"
                name="maxPrice"
                defaultValue={params.maxPrice ?? ""}
                className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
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
                className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
              >
                مدة التسليم
              </label>
              <select
                id="filter-days"
                name="maxDays"
                defaultValue={params.maxDays ?? ""}
                className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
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
            <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-12 text-center">
              <p className="text-base font-bold text-[var(--text)]">
                لا توجد خدمات مطابقة لخيارات البحث الحالية
              </p>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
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
