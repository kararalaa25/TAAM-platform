import Link from "next/link";
import { ArrowLeft, MapPin, ShieldCheck, Wallet } from "lucide-react";
import { CategoryIcon } from "@/components/marketplace/CategoryIcon";
import { HeroSearch } from "@/components/marketplace/HeroSearch";
import { ServiceCard } from "@/components/marketplace/ServiceCard";
import { getCategories, getServices } from "@/lib/catalog";
import { MIN_TRANSFER_IQD, PLATFORM_FEE_PERCENT } from "@/lib/constants";
import { CATEGORY_SUBCATEGORIES } from "@/lib/subcategories";

export default async function HomePage() {
  const [categories, { services, isPreview }] = await Promise.all([
    getCategories(),
    getServices(),
  ]);

  const featured = services.slice(0, 6);
  const tickerItems = [...services, ...services];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden pb-16 pt-16 sm:pb-20 sm:pt-28">
        <div
          className="hero-grid pointer-events-none absolute inset-0"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1 text-xs font-medium text-[var(--text-soft)] shadow-xs sm:text-sm">
            <span
              className="h-2 w-2 rounded-full bg-[var(--accent)]"
              style={{ boxShadow: "0 0 10px var(--accent)" }}
            />
            <span>
              مصمَّمة لـ{" "}
              <span className="font-bold text-[var(--accent)]">أصحاب المشاريع</span>{" "}
              في العراق
            </span>
          </div>

          {/* Display Headline */}
          <h1 className="mt-6 text-[2.25rem] font-black leading-[1.22] tracking-tight text-[var(--text)] sm:text-6xl lg:text-[4.25rem]">
            حيث تلتقي كفاءات العراق{" "}
            <span className="text-[var(--accent)]">بالخدمات المصغرة</span>.
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            تَمّ يجمع المستقلين المحترفين بأصحاب المشاريع في العراق، بضمان مالي
            ذري ودفع محلي عبر زين كاش وكي كارد.
          </p>

          <HeroSearch />

          {/* Stats Row with Rotated Diamond */}
          <div className="relative mx-auto mt-14 max-w-2xl border-t border-[var(--border)] pt-10">
            <div className="grid grid-cols-2 items-center gap-4">
              <div>
                <p className="stats-number text-4xl font-black tabular-nums sm:text-6xl">
                  10
                </p>
                <p className="mt-2 text-xs text-[var(--text-muted)] sm:text-sm">
                  تصنيفات رقمية متكاملة
                </p>
              </div>
              <div>
                <p className="stats-number text-4xl font-black tabular-nums sm:text-6xl">
                  18
                </p>
                <p className="mt-2 text-xs text-[var(--text-muted)] sm:text-sm">
                  محافظة عراقية مغطّاة
                </p>
              </div>
            </div>
            <span
              className="pointer-events-none absolute start-1/2 top-1/2 mt-5 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--accent)]"
              style={{ boxShadow: "0 0 14px var(--accent)" }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Live Services Ticker */}
        <div className="mt-14">
          <p className="mb-4 flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            أحدث الخدمات المضافة في المنصة
          </p>
          <div className="marquee-mask overflow-hidden">
            <div className="animate-marquee gap-3 px-3">
              {tickerItems.map((item, idx) => (
                <Link
                  key={`${item.id}-${idx}`}
                  href={`/services/${item.id}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs text-[var(--text-soft)] shadow-xs transition hover:border-[var(--accent-ring)] hover:text-[var(--text)]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  <span className="font-semibold text-[var(--text)]">
                    {item.category?.name_ar}
                  </span>
                  <span className="text-[var(--text-muted)]">•</span>
                  <span className="max-w-[220px] truncate">{item.title}</span>
                  <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)]">
                    <MapPin
                      className="h-3 w-3 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    {item.governorate}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section
        id="categories"
        className="mx-auto max-w-[1500px] px-6 py-12 lg:py-16"
      >
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
              التصنيفات
            </span>
            <h2 className="mt-3 text-3xl font-black leading-[1.3] tracking-tight text-[var(--text)] sm:text-4xl">
              كل ما تحتاجه لتنمية مشروعك.
            </h2>
          </div>
          <Link
            href="/services"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[var(--accent)] transition hover:opacity-80"
          >
            تصفّح الكتالوج الكامل
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((cat) => {
            const previewSubs = (CATEGORY_SUBCATEGORIES[cat.slug] ?? []).slice(0, 2);
            return (
              <Link
                key={cat.slug}
                href={`/services?category=${cat.slug}`}
                className="group rounded-[1.5rem] border border-[var(--border)] bg-[var(--surface-glass)] p-1 transition hover:border-[var(--accent-ring)] hover:shadow-sm"
              >
                <div className="flex h-full flex-col items-center gap-2.5 rounded-[1.2rem] border border-[var(--border-subtle)] bg-[var(--surface)] p-5 text-center">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-ring)] transition group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-fg)]">
                    <CategoryIcon name={cat.icon} className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-bold text-[var(--text)]">
                    {cat.name_ar}
                  </span>
                  {previewSubs.length > 0 && (
                    <span className="line-clamp-1 text-[11px] text-[var(--text-muted)]">
                      {previewSubs.join("، ")}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How It Works Timeline */}
      <section
        id="how-it-works"
        className="mx-auto max-w-[1500px] px-6 py-12 lg:py-16"
      >
        <div className="mb-10 max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
            كيف تعمل المنصة
          </span>
          <h2 className="mt-3 text-3xl font-black leading-[1.3] tracking-tight text-[var(--text)] sm:text-4xl">
            ثلاث خطوات بسيطة لإنجاز عملك بأمان.
          </h2>
        </div>

        <ol className="grid gap-8 border-t border-[var(--border)] pt-10 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "اختر الخدمة واحجز الرصيد",
              desc: "تصفح الخدمات المراجعة حسب المحافظة أو السعر، ويُحجز المبلغ بأمان داخل الضمان المالي فور الطلب بعمولة مشتري 0%.",
            },
            {
              step: "02",
              title: "تواصل واستلم الملفات بأمان",
              desc: "أرسل المتطلبات ليبدأ عداد التسليم، وتابع العمل عبر المحادثة المباشرة واستلم الملفات المحمية داخل المنصة.",
            },
            {
              step: "03",
              title: "وافق على التسليم وقيّم التجربة",
              desc: "تُحوّل الأرباح للبائع بعد موافقتك (أو تلقائياً بعد 72 ساعة) ويمكنه السحب عبر زين كاش أو كي كارد فوراً.",
            },
          ].map((item) => (
            <li key={item.step} className="relative pt-2">
              <span
                className="pointer-events-none absolute -top-[45px] start-0 h-2.5 w-2.5 rotate-45 bg-[var(--accent)]"
                style={{ boxShadow: "0 0 10px var(--accent)" }}
                aria-hidden="true"
              />
              <span className="font-mono text-xs font-bold text-[var(--accent)]">
                {item.step}
              </span>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-[var(--text)]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
                {item.desc}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Featured Services */}
      <section className="mx-auto max-w-[1500px] px-6 py-12 lg:py-16">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
              خدمات مختارة
            </span>
            <h2 className="mt-3 text-3xl font-black leading-[1.3] tracking-tight text-[var(--text)] sm:text-4xl">
              خدمات مميزة من مستقلين موثقين.
            </h2>
            {isPreview && (
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                بيانات معاينة محلية — أضف خدمات حقيقية من لوحة البائع لتظهر هنا.
              </p>
            )}
          </div>
          <Link
            href="/services"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[var(--accent)] transition hover:opacity-80"
          >
            عرض جميع الخدمات
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {featured.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      </section>

      {/* Trust Highlights */}
      <section className="mx-auto max-w-[1500px] px-6 py-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-[var(--text)]">
              ضمان مالي ذري (Escrow)
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-[var(--text-muted)]">
              لا تُصرف أموالك إلا بعد موافقتك على التسليم، مع حماية كاملة ضد
              مشاركة أرقام التواصل قبل بدء الطلب.
            </p>
          </div>
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-[var(--text)]">
              زين كاش وكي كارد
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-[var(--text-muted)]">
              إيداع وسحب محلي بحد أدنى{" "}
              {MIN_TRANSFER_IQD.toLocaleString("en-US")} د.ع وبعمولة بائع{" "}
              {PLATFORM_FEE_PERCENT}% فقط.
            </p>
          </div>
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-lg font-bold text-[var(--text)]">
              تغطية كل العراق
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-[var(--text-muted)]">
              فلتر الخدمات بسهولة حسب 18 محافظة عراقية واعرض الأسعار بالدينار
              أو الدولار بضغطة واحدة.
            </p>
          </div>
        </div>
      </section>

      {/* Pre-Footer CTA Card */}
      <section className="mx-auto max-w-[1500px] px-6 py-16">
        <div className="relative overflow-hidden rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center shadow-sm sm:px-12 sm:py-20">
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56"
            style={{
              background:
                "radial-gradient(60% 100% at 50% 100%, var(--accent-glow), transparent)",
            }}
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-black leading-[1.18] tracking-tight text-[var(--text)] sm:text-5xl">
              هل أنت مستعد لإنجاز مشروعك القادم في العراق؟
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--text-muted)] sm:text-base">
              انضم الآن إلى تَمّ واشترِ أو بِع الخدمات الرقمية المصغرة بكل أمان
              وشفافية.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="brand-pill inline-flex h-12 items-center justify-center rounded-full px-7 text-sm font-bold shadow-sm"
              >
                ابدأ الآن مجاناً
              </Link>
              <Link
                href="/services"
                className="inline-flex h-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-7 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-elevated)]"
              >
                تصفّح الخدمات
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
