import type { CurrencyCode } from "@/types/phone";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = ["INR", "USD", "EUR", "GBP"];

export type FxRatesSnapshot = {
  base: CurrencyCode;
  rates: Record<string, number>;
  fetched_at: string;
  is_fallback: boolean;
};

// Conservative static fallback rates (base USD) used only when Frankfurter is unreachable
const FALLBACK_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 85.5,
  EUR: 0.92,
  GBP: 0.79,
};

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function normalizeCurrencyCode(value?: string | null): CurrencyCode {
  const upper = (value ?? "").trim().toUpperCase();
  if (upper === "INR" || upper === "USD" || upper === "EUR" || upper === "GBP") {
    return upper;
  }
  return "INR";
}

export function formatMoney(amount: number | null | undefined, currency?: string | null): string {
  if (amount == null || !Number.isFinite(amount)) {
    return "—";
  }
  const code = normalizeCurrencyCode(currency);
  const symbol = CURRENCY_SYMBOLS[code];
  const locale = code === "INR" ? "en-IN" : "en-US";
  return `${symbol}${Math.round(amount).toLocaleString(locale)}`;
}

export function convertCurrency(
  amount: number | null | undefined,
  fromCurrency: string | null | undefined,
  toCurrency: CurrencyCode,
  snapshot?: FxRatesSnapshot
): { value: number | null; converted: boolean; asOf: string | null } {
  if (amount == null || !Number.isFinite(amount)) {
    return { value: null, converted: false, asOf: null };
  }
  const from = normalizeCurrencyCode(fromCurrency);
  if (from === toCurrency) {
    return { value: amount, converted: false, asOf: null };
  }

  const rates = snapshot?.rates ?? FALLBACK_USD_RATES;
  const fromRate = from === (snapshot?.base ?? "USD") ? 1 : rates[from];
  const toRate = toCurrency === (snapshot?.base ?? "USD") ? 1 : rates[toCurrency];

  if (!fromRate || !toRate || fromRate <= 0 || toRate <= 0) {
    return { value: null, converted: false, asOf: null };
  }

  const convertedValue = (amount / fromRate) * toRate;
  return {
    value: Math.round(convertedValue * 100) / 100,
    converted: true,
    asOf: snapshot?.fetched_at ?? new Date().toISOString().slice(0, 10),
  };
}
