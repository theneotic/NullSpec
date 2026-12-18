import type { FxRatesSnapshot } from "@/lib/currency";

const FRANKFURTER_URL = "https://api.frankfurter.app/latest?from=USD&to=INR,EUR,GBP";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

let cachedSnapshot: { data: FxRatesSnapshot; expiresAt: number } | null = null;

export async function getFxRates(): Promise<FxRatesSnapshot> {
  const now = Date.now();
  if (cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot.data;
  }

  try {
    const res = await fetch(FRANKFURTER_URL, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 21600 },
    });

    if (!res.ok) {
      throw new Error(`Frankfurter HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      base?: string;
      date?: string;
      rates?: Record<string, number>;
    };

    if (!json.rates || typeof json.rates.INR !== "number") {
      throw new Error("Invalid Frankfurter payload");
    }

    const snapshot: FxRatesSnapshot = {
      base: "USD",
      rates: {
        USD: 1,
        ...json.rates,
      },
      fetched_at: json.date ?? new Date().toISOString().slice(0, 10),
      is_fallback: false,
    };

    cachedSnapshot = {
      data: snapshot,
      expiresAt: now + CACHE_TTL_MS,
    };

    return snapshot;
  } catch {
    const fallback: FxRatesSnapshot = {
      base: "USD",
      rates: {
        USD: 1,
        INR: 85.5,
        EUR: 0.92,
        GBP: 0.79,
      },
      fetched_at: new Date().toISOString().slice(0, 10),
      is_fallback: true,
    };
    return fallback;
  }
}
