import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRateLimitHeaders, jsonError } from "@/lib/api-utils";
import { computeSpecScore } from "@/lib/comparison";
import { convertCurrency, normalizeCurrencyCode } from "@/lib/currency";
import { getFxRates } from "@/lib/providers/frankfurter";
import { createPublicSupabase } from "@/lib/supabase/server";

const compareQuerySchema = z.object({
  phones: z.string().trim().min(1),
  currency: z.string().trim().optional(),
});

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = getRateLimitHeaders(ip);
  if (rl.limited) {
    return jsonError("Too many requests", 429, rl.headers);
  }

  const parsed = compareQuerySchema.safeParse({
    phones: req.nextUrl.searchParams.get("phones") ?? "",
    currency: req.nextUrl.searchParams.get("currency") ?? undefined,
  });

  if (!parsed.success) {
    return jsonError("Missing phones query parameter", 400, rl.headers);
  }

  const slugs = Array.from(
    new Set(
      parsed.data.phones
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 4);

  if (slugs.length === 0) {
    return jsonError("No valid phone slugs provided", 400, rl.headers);
  }

  const targetCurrency = normalizeCurrencyCode(parsed.data.currency ?? "INR");

  try {
    const [supabase, fx] = await Promise.all([createPublicSupabase(), getFxRates()]);
    const { data: rows, error } = await supabase
      .from("phones_public")
      .select(
        "*, brands(name, slug), phone_images(image_url, sort_order, license, attribution), phone_variants(id, model_number, region, ram_gb, storage_gb, color), benchmarks(benchmark_name, benchmark_version, score, measured_at)"
      )
      .in("slug", slugs);

    if (error) {
      return jsonError("Failed to fetch comparison phones", 500, rl.headers);
    }

    const bySlug = new Map((rows ?? []).map((r: any) => [r.slug, r]));
    const ordered = slugs
      .map((slug) => bySlug.get(slug))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((phone: any) => {
        const brandObj = Array.isArray(phone.brands) ? phone.brands[0] : phone.brands;
        const images = Array.isArray(phone.phone_images)
          ? [...phone.phone_images].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
          : [];
        const variants = Array.isArray(phone.phone_variants) ? phone.phone_variants : [];
        const benchmarks = Array.isArray(phone.benchmarks)
          ? phone.benchmarks.map((b: any) => ({
              benchmark_name: b.benchmark_name,
              score: Number(b.score),
              suite_version: b.benchmark_version ?? null,
              measured_at: b.measured_at ?? null,
            }))
          : [];
        const conversion = convertCurrency(
          phone.starting_price,
          phone.currency,
          targetCurrency,
          fx
        );
        return {
          ...phone,
          brand: (brandObj as { name?: string } | null)?.name ?? "Unknown",
          images,
          variants,
          benchmarks,
          spec_score: computeSpecScore({ ...phone, variants }),
          display_price: conversion.value,
          display_currency: targetCurrency,
          fx_converted: conversion.converted,
          fx_as_of: conversion.asOf,
        };
      });

    return NextResponse.json(
      {
        phones: ordered,
        missing_slugs: slugs.filter((s) => !bySlug.has(s)),
        currency: targetCurrency,
        fx: {
          fetched_at: fx.fetched_at,
          is_fallback: fx.is_fallback,
          label: `Reference FX rate as of ${fx.fetched_at}`,
        },
        license: "CC BY-SA 4.0",
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
          ...rl.headers,
        },
      }
    );
  } catch {
    return jsonError("Database unavailable", 503, rl.headers);
  }
}
