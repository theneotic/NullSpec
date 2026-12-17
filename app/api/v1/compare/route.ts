import { NextRequest, NextResponse } from "next/server";
import { createPublicSupabase } from "@/lib/supabase/server";
import { parseSlugList } from "@/lib/validation";
import type { ComparisonPhone } from "@/types/phone";

export async function GET(request: NextRequest) {
  const slugsRes = parseSlugList(request.nextUrl.searchParams.get("phones"), 4);
  if (!slugsRes.ok) {
    return NextResponse.json({ error: slugsRes.error }, { status: 400 });
  }
  const slugs = slugsRes.value;

  if (slugs.length === 0) {
    return NextResponse.json({ data: [], requested: [], missing: [] });
  }

  let supabase;
  try {
    supabase = createPublicSupabase();
  } catch {
    return NextResponse.json(
      { error: "Database not configured.", data: [], requested: slugs, missing: slugs },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from("phones")
    .select(
      `
      id,
      slug,
      name,
      model_number,
      launch_date,
      chipset,
      display_size_inches,
      battery_capacity_mah,
      starting_price,
      price_currency,
      operating_system,
      specifications,
      verification_status,
      updated_at,
      brand:brands(name),
      phone_variants(ram_gb, storage_gb, region, color),
      benchmarks(benchmark_name, score),
      phone_images(image_url, sort_order)
    `
    )
    .in("slug", slugs);

  if (error) {
    console.error("Compare API error:", error.message);
    return NextResponse.json({ error: "Comparison lookup failed" }, { status: 500 });
  }

  const bySlug = new Map<string, ComparisonPhone>();
  for (const row of (data ?? []) as any[]) {
    const brandName = Array.isArray(row.brand)
      ? row.brand[0]?.name ?? "Unknown brand"
      : row.brand?.name ?? "Unknown brand";

    const images = Array.isArray(row.phone_images)
      ? [...row.phone_images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : [];

    bySlug.set(row.slug, {
      id: row.id,
      slug: row.slug,
      name: row.name,
      brand: brandName,
      model_number: row.model_number ?? null,
      launch_date: row.launch_date ?? null,
      chipset: row.chipset ?? null,
      display_size_inches: row.display_size_inches ?? null,
      battery_capacity_mah: row.battery_capacity_mah ?? null,
      starting_price: row.starting_price ?? null,
      price_currency: row.price_currency ?? null,
      operating_system: row.operating_system ?? null,
      verification_status: row.verification_status ?? "unverified",
      updated_at: row.updated_at ?? null,
      specifications: row.specifications && typeof row.specifications === "object" ? row.specifications : {},
      variants: Array.isArray(row.phone_variants) ? row.phone_variants : [],
      benchmarks: Array.isArray(row.benchmarks) ? row.benchmarks : [],
      images,
    });
  }

  const ordered: ComparisonPhone[] = [];
  const missing: string[] = [];
  for (const slug of slugs) {
    const match = bySlug.get(slug);
    if (match) ordered.push(match);
    else missing.push(slug);
  }

  return NextResponse.json(
    { data: ordered, requested: slugs, missing, license: "CC BY-SA 4.0" },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
