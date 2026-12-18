import { NextRequest, NextResponse } from "next/server";
import { getRateLimitHeaders, jsonError } from "@/lib/api-utils";
import { isPriceStale } from "@/lib/providers/retailers";
import { createPublicSupabase } from "@/lib/supabase/server";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = getRateLimitHeaders(ip);
  if (rl.limited) {
    return jsonError("Too many requests", 429, rl.headers);
  }

  const { slug } = await context.params;
  if (!slug || slug.length > 120) {
    return jsonError("Invalid slug", 400, rl.headers);
  }

  try {
    const supabase = createPublicSupabase();
    const { data: phone, error } = await supabase
      .from("phones_public")
      .select("*, brands(id, name, slug)")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      return jsonError("Failed to fetch phone", 500, rl.headers);
    }
    if (!phone) {
      return jsonError("Phone not found", 404, rl.headers);
    }

    const [variantsRes, imagesRes, benchmarksRes, pricesRes, historyRes, sourcesRes] =
      await Promise.all([
        supabase.from("phone_variants").select("*").eq("phone_id", phone.id),
        supabase.from("phone_images").select("*").eq("phone_id", phone.id).order("sort_order"),
        supabase.from("benchmarks").select("*").eq("phone_id", phone.id),
        supabase
          .from("prices")
          .select("*")
          .eq("phone_id", phone.id)
          .order("checked_at", { ascending: false }),
        supabase
          .from("price_history")
          .select("*")
          .eq("phone_id", phone.id)
          .order("recorded_at", { ascending: true })
          .limit(60),
        supabase.from("phone_sources_public").select("*").eq("phone_id", phone.id),
      ]);

    const prices = (pricesRes.data ?? []).map((p) => ({
      ...p,
      is_stale: p.is_stale || isPriceStale(p.checked_at),
    }));

    return NextResponse.json(
      {
        phone,
        variants: variantsRes.data ?? [],
        images: imagesRes.data ?? [],
        benchmarks: benchmarksRes.data ?? [],
        prices,
        price_history: historyRes.data ?? [],
        sources: sourcesRes.data ?? [],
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
