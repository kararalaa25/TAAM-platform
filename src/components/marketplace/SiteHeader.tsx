"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Shield,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { CurrencyToggle } from "./CurrencyToggle";

function TammMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="9" fill="#ec6b2f" />
      <path
        d="M9.5 16.5L14 21L22.5 11.5"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const NAV_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/services", label: "الخدمات", icon: Search },
  { href: "/requests", label: "طلبات الخدمات", icon: Megaphone },
  { href: "/wallet", label: "المحفظة", icon: Wallet },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    const loadProfile = async (userId: string, email: string | undefined) => {
      setUserEmail(email ?? "حسابي");
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .single();
      setUserRole(data?.role ?? "user");
    };

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        loadProfile(user.id, user.email);
      } else {
        setUserEmail(null);
        setUserRole(null);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadProfile(session.user.id, session.user.email);
      } else {
        setUserEmail(null);
        setUserRole(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    setUserRole(null);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-white/[0.09] bg-[#1a1a1a]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-8">
        {/* Start (Right in RTL): Brand */}
        <Link href="/" className="flex items-center gap-2.5 text-white">
          <TammMark />
          <span className="[font-family:var(--font-cairo),sans-serif] text-xl font-bold tracking-tight">
            تَمّ
          </span>
        </Link>

        {/* Center: Floating pill nav (desktop) */}
        <nav
          className="hidden items-center gap-1 rounded-full border border-white/[0.09] bg-white/5 p-1 lg:flex"
          aria-label="التنقل الرئيسي"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  active
                    ? "brand-pill shadow-sm"
                    : "text-[#a4a4a4] hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* End (Left in RTL): Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.12] bg-white/5 text-white transition hover:bg-white/10 lg:hidden"
            aria-label="القائمة"
            aria-expanded={mobileOpen}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <CurrencyToggle />

          {userEmail ? (
            <>
              <Link
                href="/dashboard"
                className="hidden h-8 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-[0.8rem] font-medium text-white transition hover:bg-white/10 sm:inline-flex"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-[#ec6b2f]" aria-hidden="true" />
                لوحة البائع
              </Link>

              {userRole === "admin" && (
                <Link
                  href="/admin"
                  className="hidden h-8 items-center justify-center gap-1.5 rounded-full border border-[#ec6b2f]/40 bg-[#ec6b2f]/15 px-3.5 text-[0.8rem] font-semibold text-[#fdba74] transition hover:bg-[#ec6b2f]/25 sm:inline-flex"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  الإدارة
                </Link>
              )}

              <span
                className="hidden max-w-[140px] truncate text-xs text-[#a4a4a4] xl:inline"
                title={userEmail}
              >
                {userEmail}
              </span>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-[0.8rem] font-medium text-white transition hover:bg-red-500/15 hover:text-red-300"
                title="تسجيل الخروج"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden h-8 items-center justify-center rounded-full border border-white/15 bg-white/5 px-3.5 text-[0.8rem] font-medium text-white transition hover:bg-white/10 sm:inline-flex"
              >
                تسجيل الدخول
              </Link>

              <Link
                href="/login"
                className="brand-pill inline-flex h-8 items-center justify-center gap-1 rounded-full px-4 text-[0.8rem] font-semibold shadow-sm"
              >
                <Sparkles className="hidden h-3 w-3 sm:inline" aria-hidden="true" />
                ابدأ الآن
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-b border-white/[0.09] bg-[#1a1a1a] px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="قائمة الهاتف">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#d4d4d4] hover:bg-white/5 hover:text-white"
              >
                <Icon className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                {label}
              </Link>
            ))}
            {userEmail ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#d4d4d4] hover:bg-white/5 hover:text-white"
                >
                  <LayoutDashboard className="h-4 w-4 text-[#ec6b2f]" aria-hidden="true" />
                  لوحة البائع
                </Link>
                {userRole === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#fdba74] hover:bg-white/5"
                  >
                    <Shield className="h-4 w-4" aria-hidden="true" />
                    الإدارة
                  </Link>
                )}
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="mt-1 flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white sm:hidden"
              >
                تسجيل الدخول
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
