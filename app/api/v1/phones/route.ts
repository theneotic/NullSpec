import { NextRequest, NextResponse } from "next/server";
import { createPublicSupabase } from "@/lib/supabase/server";
import {
  parseBrandParam,
  parseLimit,
  parseSearchQuery,
  parseSlugList,
  quotePostgrestLike,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const limit = parseLimit(params.get("limit"), 24, 100);

  const qRes = parseSearchQuery(params.get("q"));
  if (!qRes.ok) {
    return NextResponse.json({ error: qRes.error }, { status: 400 });
  }

  const excludeRes = parseSlugList(params.get("exclude"), 20);
  if (!excludeRes.ok) {
    return NextResponse.json({ error: excludeRes.error }, { status: 400 });
  }

  const brandRes = parseBrandParam(params.get("brand"));
  if (!brandRes.ok) {
    return NextResponse.json({ error: brandRes.error }, { status: 400 });
  }

  let supabase;
  try {
    supabase = createPublicSupabase();
  } catch {
    return NextResponse.json(
      { error: "Database not configured.", data: [], count: 0 },
      { status: 503 }
    );
  }

  let brandId: string | null = null;
  if (brandRes.kind === "uuid") {
    brandId = brandRes.value;
  } else if (brandRes.kind === "slug") {
    const { data: brandRow } = await supabase
      .from("brands")
      .select("id")
      .eq("slug", brandRes.value)
      .maybeSingle();
    if (!brandRow) {
      return NextResponse.json(
        { data: [], count: 0, license: "CC BY-SA 4.0" },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
      );
    }
    brandId = brandRow.id;
  }

  let query = supabase
    .from("phones")
    .select(
      "id,slug,name,model_number,chipset,display_size_inches,battery_capacity_mah,starting_price,price_currency,verification_status,brand:brands(name)"
    )
    .order("name")
    .limit(limit + excludeRes.value.length);

  if (qRes.value) {
    const pat = quotePostgrestLike(qRes.value);
    query = query.or(`name.ilike.${pat},model_number.ilike.${pat},chipset.ilike.${pat}`);
  }

  if (brandId) {
    query = query.eq("brand_id", brandId);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Phones API error:", error.message);
    return NextResponse.json({ error: "Unable to load phones" }, { status: 500 });
  }

  const excludeSet = new Set(excludeRes.value);
  const normalized = (data ?? [])
    .filter((row: any) => !excludeSet.has(row.slug))
    .slice(0, limit)
    .map((row: any) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      model_number: row.model_number ?? null,
      brand: Array.isArray(row.brand) ? row.brand[0]?.name ?? "Unknown" : row.brand?.name ?? "Unknown",
      chipset: row.chipset ?? null,
      display_size: row.display_size_inches ?? null,
      battery_mah: row.battery_capacity_mah ?? null,
      starting_price: row.starting_price ?? null,
      currency: row.price_currency ?? null,
      verification_status: row.verification_status ?? "unverified",
    }));

  return NextResponse.json(
    { data: normalized, count: normalized.length, license: "CC BY-SA 4.0" },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
