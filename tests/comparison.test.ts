import test from "node:test";
import assert from "node:assert/strict";
import { buildComparisonMatrix } from "../lib/comparison";
import type { ComparisonPhone } from "../types/phone";

function makePhone(overrides: Partial<ComparisonPhone>): ComparisonPhone {
  return {
    id: "id-1",
    slug: "phone-a",
    name: "Phone A",
    brand: "BrandA",
    model_number: null,
    launch_date: "2025-01-01",
    chipset: "Snapdragon 8 Gen 3",
    display_size_inches: 6.7,
    battery_capacity_mah: 5000,
    starting_price: 50000,
    price_currency: "INR",
    operating_system: "Android 15",
    verification_status: "verified",
    updated_at: null,
    specifications: {},
    variants: [],
    benchmarks: [],
    images: [],
    ...overrides,
  };
}

test("buildComparisonMatrix does not rank mismatched currencies", () => {
  const a = makePhone({ slug: "a", starting_price: 40000, price_currency: "INR" });
  const b = makePhone({ slug: "b", starting_price: 699, price_currency: "USD" });
  const { sections } = buildComparisonMatrix([a, b]);
  const priceRow = sections.flatMap((s) => s.rows).find((r) => r.key === "starting_price");
  assert.ok(priceRow);
  assert.equal(priceRow.cells[0].isWinner, false);
  assert.equal(priceRow.cells[1].isWinner, false);
});

test("buildComparisonMatrix requires matching benchmark suite and version", () => {
  const a = makePhone({
    slug: "a",
    benchmarks: [{ benchmark_name: "AnTuTu", suite_version: "v10", score: 1500000 }],
  });
  const b = makePhone({
    slug: "b",
    benchmarks: [{ benchmark_name: "AnTuTu", suite_version: "v9", score: 1200000 }],
  });
  const mismatch = buildComparisonMatrix([a, b]);
  const mismatchRow = mismatch.sections.flatMap((s) => s.rows).find((r) => r.key === "benchmark");
  assert.equal(mismatchRow?.cells[0].isWinner, false);
  assert.equal(mismatchRow?.cells[1].isWinner, false);

  const c = makePhone({
    slug: "c",
    benchmarks: [{ benchmark_name: "AnTuTu", suite_version: "v10", score: 1200000 }],
  });
  const match = buildComparisonMatrix([a, c]);
  const matchRow = match.sections.flatMap((s) => s.rows).find((r) => r.key === "benchmark");
  assert.equal(matchRow?.cells[0].isWinner, true);
  assert.equal(matchRow?.cells[1].isWinner, false);
});

test("buildComparisonMatrix parses 60-120Hz range and excludes subjective specs from winners", () => {
  const a = makePhone({
    slug: "a",
    display_size_inches: 6.9,
    specifications: { display: { refresh_rate: "60-120Hz" }, build: { weight_g: 220 } },
  });
  const b = makePhone({
    slug: "b",
    display_size_inches: 6.1,
    specifications: { display: { refresh_rate: "90Hz" }, build: { weight_g: 170 } },
  });
  const { sections } = buildComparisonMatrix([a, b]);
  const rows = sections.flatMap((s) => s.rows);
  const hzRow = rows.find((r) => r.key === "refresh_rate");
  const sizeRow = rows.find((r) => r.key === "display_size");
  const weightRow = rows.find((r) => r.key === "weight");

  assert.equal(hzRow?.cells[0].numeric, 120);
  assert.equal(hzRow?.cells[0].isWinner, true);
  assert.equal(sizeRow?.cells[0].isWinner, false);
  assert.equal(weightRow?.cells[1].isWinner, false);
});

test("buildComparisonMatrix awards no winner on ties", () => {
  const a = makePhone({ slug: "a", battery_capacity_mah: 5000 });
  const b = makePhone({ slug: "b", battery_capacity_mah: 5000 });
  const { sections } = buildComparisonMatrix([a, b]);
  const batteryRow = sections.flatMap((s) => s.rows).find((r) => r.key === "battery_capacity");
  assert.ok(batteryRow);
  assert.equal(batteryRow.cells[0].isWinner, false);
  assert.equal(batteryRow.cells[1].isWinner, false);
});
