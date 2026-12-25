"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Smartphone } from "lucide-react";
import { IRAQI_GOVERNORATES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

export function OnboardingForm({
  userId,
  initialFullName,
  initialPhone,
  initialGovernorate,
}: {
  userId: string;
  initialFullName: string;
  initialPhone: string;
  initialGovernorate: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") || "/services";
  const nextPath =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/services";

  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone || "+9647");
  const [governorate, setGovernorate] = useState(
    initialGovernorate || IRAQI_GOVERNORATES[0]
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedPhone = phone.replace(/[\s\-()]/g, "");
    if (!/^\+9647[3-9][0-9]{8}$/.test(normalizedPhone)) {
      setError(
        "يرجى إدخال رقم واتساب/هاتف عراقي صحيح بصيغة +9647XXXXXXXXX"
      );
      return;
    }

    if (fullName.trim().length < 2) {
      setError("يرجى إدخال الاسم الكامل.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: normalizedPhone,
          governorate,
        })
        .eq("id", userId);

      if (updateErr) {
        setError(updateErr.message);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-[1.75rem] border border-[var(--border)] bg-[var(--surface-glass)] p-1.5">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[1.4rem] border border-[var(--border-subtle)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="mb-4 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
            <Smartphone className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-black text-[var(--text)]">
            أكمل بيانات حسابك
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            رقم الواتساب / الهاتف إلزامي لإرسال إشعارات الطلبات والإيداع والسحب.
          </p>
        </div>

        <div>
          <label
            htmlFor="full-name"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            الاسم الكامل
          </label>
          <input
            id="full-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="مثال: أحمد علي"
            required
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="phone"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            رقم الواتساب / الهاتف العراقي (إلزامي)
          </label>
          <input
            id="phone"
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+9647701234567"
            required
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-4 text-start text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label
            htmlFor="governorate"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-soft)]"
          >
            المحافظة
          </label>
          <select
            id="governorate"
            value={governorate}
            onChange={(e) => setGovernorate(e.target.value)}
            className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-4 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          >
            {IRAQI_GOVERNORATES.map((gov) => (
              <option key={gov} value={gov}>
                {gov}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="brand-pill h-12 w-full rounded-full text-sm font-bold disabled:opacity-60"
        >
          {busy ? "جارٍ الحفظ..." : "حفظ والمتابعة"}
        </button>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          لا يُعرض رقمك للعامة — يُستخدم للتواصل والإشعارات الرسمية فقط.
        </p>
      </form>
    </div>
  );
}
