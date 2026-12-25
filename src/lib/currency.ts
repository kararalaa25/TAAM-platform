import { DEFAULT_IQD_PER_USD } from "./constants";

export type DisplayCurrency = "IQD" | "USD";

export function formatIQD(amountIqd: number): string {
  const rounded = Math.round(amountIqd);
  return `${new Intl.NumberFormat("en-US").format(rounded)} د.ع`;
}

export function formatUSD(
  amountIqd: number,
  rate: number = DEFAULT_IQD_PER_USD
): string {
  const usd = amountIqd / rate;
  return `$${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: usd % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(usd)}`;
}

export function formatPrice(
  amountIqd: number,
  currency: DisplayCurrency,
  rate: number = DEFAULT_IQD_PER_USD
): string {
  return currency === "USD" ? formatUSD(amountIqd, rate) : formatIQD(amountIqd);
}
