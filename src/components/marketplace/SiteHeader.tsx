"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Search,
  Shield,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { ThemeToggle } from "./ThemeToggle";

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
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M9.5 16.5L14 21L22.5 11.5"
        stroke="var(--accent-fg)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const NAV_ITEMS = [
  { href: "/", label: "الرئيسية", shortLabel: "الرئيسية", icon: Home },
  { href: "/services", label: "الخدمات", shortLabel: "الخدمات", icon: Search },
  {
    href: "/requests",
    label: "طلبات الخدمات",
    shortLabel: "الطلبات",
    icon: Megaphone,
  },
  { href: "/wallet", label: "المحفظة", shortLabel: "المحفظة", icon: Wallet },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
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
    <>
      <header className="sticky top-0 z-40 h-16 border-b border-[var(--border)] bg-[var(--bg-header)] backdrop-blur-md">
        <div className="relative mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-8">
          {/* Start (Right in RTL): Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-[var(--text)]">
            <TammMark />
            <span className="[font-family:var(--font-cairo),sans-serif] text-xl font-bold tracking-tight">
              تَمّ
            </span>
          </Link>

          {/* Center: True-centered floating pill nav (desktop) */}
          <nav
            className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-glass)] p-1 lg:absolute lg:left-1/2 lg:flex lg:-translate-x-1/2"
            aria-label="التنقل الرئيسي"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition ${
                    active
                      ? "brand-pill shadow-sm"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* End (Left in RTL): Actions */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggle />

            {userEmail ? (
              <>
                <Link
                  href="/dashboard"
                  className="hidden h-8 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-3.5 text-[0.8rem] font-medium text-[var(--text)] transition hover:bg-[var(--surface-elevated)] sm:inline-flex"
                >
                  <LayoutDashboard
                    className="h-3.5 w-3.5 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  لوحة البائع
                </Link>

                {userRole === "admin" && (
                  <Link
                    href="/admin"
                    className="hidden h-8 items-center justify-center gap-1.5 rounded-full border border-[var(--accent-ring)] bg-[var(--accent-soft)] px-3.5 text-[0.8rem] font-semibold text-[var(--accent)] transition hover:opacity-90 sm:inline-flex"
                  >
                    <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                    الإدارة
                  </Link>
                )}

                <span
                  className="hidden max-w-[140px] truncate text-xs text-[var(--text-muted)] xl:inline"
                  title={userEmail}
                >
                  {userEmail}
                </span>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-3 text-[0.8rem] font-medium text-[var(--text)] transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-500"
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
                  className="hidden h-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-3.5 text-[0.8rem] font-medium text-[var(--text)] transition hover:bg-[var(--surface-elevated)] sm:inline-flex"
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
      </header>

      {/* Mobile Bottom Icon Navigation Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--bg-header)] backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="التنقل السفلي"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-4 items-center px-2">
          {NAV_ITEMS.map(({ href, shortLabel, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  active
                    ? "text-[var(--accent)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                <span
                  className={`inline-flex h-7 w-12 items-center justify-center rounded-full transition ${
                    active ? "bg-[var(--accent-soft)]" : ""
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>{shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
