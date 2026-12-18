import { NextRequest, NextResponse } from "next/server";
import { getRateLimitHeaders, jsonError } from "@/lib/api-utils";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { createPublicSupabase } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = getRateLimitHeaders(ip);
  if (rl.limited) {
    return jsonError("Too many requests", 429, rl.headers);
  }

  try {
    const supabase = createPublicSupabase();
    const { data: brands, error } = await supabase
      .from("brands")
      .select("id, name, slug")
      .order("name", { ascending: true })
      .limit(100);

    if (error) {
      return jsonError("Failed to fetch filter facets", 500, rl.headers);
    }

    return NextResponse.json(
      {
        brands: brands ?? [],
        ram_tiers: [4, 6, 8, 12, 16, 24],
        battery_ranges: [
          { label: "4000+ mAh", min: 4000 },
          { label: "5000+ mAh", min: 5000 },
          { label: "6000+ mAh", min: 6000 },
        ],
        refresh_rates: [60, 90, 120, 144, 165],
        price_ranges_inr: [
          { label: "Under ₹15,000", max: 15000 },
          { label: "₹15,000 – ₹30,000", min: 15000, max: 30000 },
          { label: "₹30,000 – ₹50,000", min: 30000, max: 50000 },
          { label: "Flagships (₹50,000+)", min: 50000 },
        ],
        currencies: SUPPORTED_CURRENCIES,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
          ...rl.headers,
        },
      }
    );
  } catch {
    return jsonError("Database unavailable", 503, rl.headers);
  }
}
