import Link from "next/link";
import { MapPin, ShieldCheck, Wallet } from "lucide-react";
import {
  DEFAULT_IQD_PER_USD,
  MIN_TRANSFER_IQD,
  PLATFORM_FEE_PERCENT,
} from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-t-[var(--accent)] bg-[var(--bg-footer)] text-[var(--text-muted)]">
      <div className="mx-auto max-w-[1500px] px-6 py-12 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-3">
          {/* Col 1: Brand */}
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-[var(--text)]"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="[font-family:var(--font-cairo),sans-serif] text-xl font-bold">
                تَمّ
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-7">
              سوق الخدمات المصغرة العراقي. نربط أصحاب المشاريع بالمستقلين
              المحترفين داخل العراق بحماية الضمان المالي والدفع المحلي.
            </p>
          </div>

          {/* Col 2: Quick Links */}
          <div className="space-y-3 text-sm">
            <h3 className="font-bold text-[var(--text)]">روابط سريعة</h3>
            <ul className="space-y-2">
              <li>
                <Link href="/services" className="transition hover:text-[var(--text)]">
                  تصفح الخدمات
                </Link>
              </li>
              <li>
                <Link href="/requests" className="transition hover:text-[var(--text)]">
                  طلبات الخدمات
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="transition hover:text-[var(--text)]">
                  كيف يعمل الضمان المالي؟
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition hover:text-[var(--text)]">
                  تسجيل الدخول / إنشاء حساب
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Payments & Location */}
          <div className="space-y-3 text-sm">
            <h3 className="font-bold text-[var(--text)]">الشفافية والمدفوعات</h3>
            <div className="flex items-start gap-2.5">
              <Wallet
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p>عمولة البائع: {PLATFORM_FEE_PERCENT}% ثابتة • عمولة المشتري: 0%</p>
                <p>
                  الحد الأدنى للإيداع والسحب:{" "}
                  {MIN_TRANSFER_IQD.toLocaleString("en-US")} د.ع
                </p>
                <p className="font-medium text-[var(--text-soft)]">
                  زين كاش • كي كارد (1$ = {DEFAULT_IQD_PER_USD.toLocaleString("en-US")} د.ع)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>العراق — نخدم جميع المحافظات (18 محافظة)</span>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs">
          <p>© {new Date().getFullYear()} تَمّ — جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-4">
            <span className="font-mono text-[11px] opacity-70">MVP v0.1.0</span>
            <span>ضمان مالي ذري • 72 ساعة</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
