import test from "node:test";
import assert from "node:assert/strict";
import { convertCurrency, formatMoney, normalizeCurrencyCode } from "../lib/currency";

test("normalizeCurrencyCode defaults to INR for unknown values", () => {
  assert.equal(normalizeCurrencyCode("usd"), "USD");
  assert.equal(normalizeCurrencyCode("eur"), "EUR");
  assert.equal(normalizeCurrencyCode("xyz"), "INR");
  assert.equal(normalizeCurrencyCode(null), "INR");
});

test("formatMoney formats INR and USD cleanly", () => {
  assert.equal(formatMoney(29999, "INR"), "₹29,999");
  assert.equal(formatMoney(799, "USD"), "$799");
  assert.equal(formatMoney(null, "INR"), "—");
});

test("convertCurrency converts using snapshot rates and returns asOf", () => {
  const snapshot = {
    base: "USD" as const,
    rates: { USD: 1, INR: 85, EUR: 0.9, GBP: 0.8 },
    fetched_at: "2026-12-18",
    is_fallback: false,
  };

  const same = convertCurrency(500, "USD", "USD", snapshot);
  assert.equal(same.value, 500);
  assert.equal(same.converted, false);

  const inr = convertCurrency(100, "USD", "INR", snapshot);
  assert.equal(inr.value, 8500);
  assert.equal(inr.converted, true);
  assert.equal(inr.asOf, "2026-12-18");
});
