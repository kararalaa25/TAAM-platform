"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin, Search } from "lucide-react";
import { IRAQI_GOVERNORATES } from "@/lib/constants";

export function HeroSearch() {
  const [role, setRole] = useState<"buyer" | "seller">("buyer");
  const [query, setQuery] = useState("");
  const [governorate, setGovernorate] = useState("");

  return (
    <div className="mt-8 flex flex-col items-center">
      {/* Role Toggle Pill */}
      <div
        className="mb-6 inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm font-medium backdrop-blur-sm"
        role="radiogroup"
        aria-label="نوع الحساب"
      >
        <button
          type="button"
          role="radio"
          aria-checked={role === "buyer"}
          onClick={() => setRole("buyer")}
          className={`rounded-full px-5 py-1.5 transition ${
            role === "buyer"
              ? "brand-pill font-semibold shadow-sm"
              : "text-[#a1a1a1] hover:text-white"
          }`}
        >
          أبحث عن خدمة
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={role === "seller"}
          onClick={() => setRole("seller")}
          className={`rounded-full px-5 py-1.5 transition ${
            role === "seller"
              ? "brand-pill font-semibold shadow-sm"
              : "text-[#a1a1a1] hover:text-white"
          }`}
        >
          أقدّم خدمة
        </button>
      </div>

      {/* Unified Pill Search Bar */}
      {role === "buyer" ? (
        <form
          action="/services"
          method="GET"
          className="flex w-full max-w-2xl flex-col items-stretch gap-2 rounded-[2rem] border border-white/10 bg-white/[0.05] p-1.5 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-0 sm:rounded-full sm:p-2"
        >
          <div className="relative flex flex-1 items-center">
            <Search
              className="pointer-events-none absolute start-4 h-4 w-4 text-[#a1a1a1]"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="تصميم شعار، صفحة هبوط، مونتاج، تسويق..."
              className="h-12 w-full bg-transparent pe-3 ps-11 text-sm text-white outline-none placeholder:text-[#a1a1a1]"
            />
          </div>

          <span
            className="hidden h-6 w-px bg-white/10 sm:block"
            aria-hidden="true"
          />

          <div className="relative flex items-center sm:w-40">
            <MapPin
              className="pointer-events-none absolute start-3 h-4 w-4 text-[#ec6b2f]"
              aria-hidden="true"
            />
            <select
              name="governorate"
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              aria-label="المحافظة"
              className="h-12 w-full appearance-none bg-transparent pe-4 ps-9 text-sm text-white outline-none [&>option]:bg-[#171717] [&>option]:text-white"
            >
              <option value="">كل العراق</option>
              {IRAQI_GOVERNORATES.map((gov) => (
                <option key={gov} value={gov}>
                  {gov}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="brand-pill h-12 shrink-0 rounded-full px-6 text-sm font-semibold shadow-sm"
          >
            ابحث عن خدمة
          </button>
        </form>
      ) : (
        <div className="flex w-full max-w-2xl flex-col items-center justify-between gap-3 rounded-[2rem] border border-white/10 bg-white/[0.05] px-6 py-4 backdrop-blur-sm sm:flex-row sm:rounded-full sm:py-2.5">
          <p className="text-sm text-[#d4d4d4]">
            اعرض مهاراتك واستلم أرباحك عبر زين كاش أو كي كارد بعمولة 15% فقط.
          </p>
          <Link
            href="/login?next=/dashboard"
            className="brand-pill inline-flex h-11 shrink-0 items-center justify-center rounded-full px-6 text-sm font-semibold"
          >
            أضف خدمتك الآن
          </Link>
        </div>
      )}

      <Link
        href="/login"
        className="mt-4 inline-flex items-center gap-1.5 text-sm text-[#a1a1a1] transition hover:text-white"
      >
        أو أنشئ حساباً مجاناً
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}
