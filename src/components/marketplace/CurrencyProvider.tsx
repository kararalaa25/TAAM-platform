"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { DEFAULT_IQD_PER_USD } from "@/lib/constants";
import { formatPrice, type DisplayCurrency } from "@/lib/currency";

interface CurrencyContextValue {
  currency: DisplayCurrency;
  setCurrency: (c: DisplayCurrency) => void;
  toggleCurrency: () => void;
  rate: number;
  format: (amountIqd: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<DisplayCurrency>("IQD");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tamm_currency");
      if (saved === "IQD" || saved === "USD") {
        setCurrencyState(saved);
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const setCurrency = (next: DisplayCurrency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem("tamm_currency", next);
    } catch {
      // Ignore storage errors.
    }
  };

  const toggleCurrency = () =>
    setCurrency(currency === "IQD" ? "USD" : "IQD");

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        toggleCurrency,
        rate: DEFAULT_IQD_PER_USD,
        format: (amountIqd) =>
          formatPrice(amountIqd, currency, DEFAULT_IQD_PER_USD),
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency must be used within CurrencyProvider");
  }
  return ctx;
}
