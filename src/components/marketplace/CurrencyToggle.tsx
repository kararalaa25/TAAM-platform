"use client";

import { useCurrency } from "./CurrencyProvider";

export function CurrencyToggle() {
  const { currency, setCurrency, rate } = useCurrency();

  return (
    <div
      className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-glass)] p-0.5 text-xs font-semibold"
      role="group"
      aria-label="تبديل عملة العرض"
      title={`سعر العرض: 1$ = ${rate.toLocaleString("en-US")} د.ع`}
    >
      <button
        type="button"
        onClick={() => setCurrency("IQD")}
        className={`rounded-full px-2.5 py-1 transition ${
          currency === "IQD"
            ? "brand-pill"
            : "text-[var(--text-muted)] hover:text-[var(--text)]"
        }`}
        aria-pressed={currency === "IQD"}
      >
        د.ع
      </button>
      <button
        type="button"
        onClick={() => setCurrency("USD")}
        className={`rounded-full px-2.5 py-1 transition ${
          currency === "USD"
            ? "brand-pill"
            : "text-[var(--text-muted)] hover:text-[var(--text)]"
        }`}
        aria-pressed={currency === "USD"}
      >
        USD
      </button>
    </div>
  );
}
