import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRateLimitHeaders, jsonError } from "@/lib/api-utils";
import { computeSpecScore } from "@/lib/comparison";
import { createPublicSupabase } from "@/lib/supabase/server";

const phonesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  brand: z.string().trim().max(80).optional(),
  min_price: z.coerce.number().min(0).optional(),
  max_price: z.coerce.number().min(0).optional(),
  ram_gte: z.coerce.number().int().min(1).max(64).optional(),
  battery_gte: z.coerce.number().int().min(500).max(30000).optional(),
  refresh_rate_gte: z.coerce.number().int().min(30).max(240).optional(),
  verification: z.enum(["verified", "reported", "unverified"]).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "battery_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(24),
  exclude: z.string().trim().max(500).optional(),
});

function sanitizeUnicodeQuery(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[^\p{L}\p{N}\s\-+.]/gu, " ").trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = getRateLimitHeaders(ip);
  if (rl.limited) {
    return jsonError("Too many requests", 429, rl.headers);
  }

  const sp = req.nextUrl.searchParams;
  const parsed = phonesQuerySchema.safeParse({
    q: sp.get("q") ?? undefined,
    brand: sp.get("brand") ?? undefined,
    min_price: sp.get("min_price") ?? undefined,
    max_price: sp.get("max_price") ?? undefined,
    ram_gte: sp.get("ram_gte") ?? undefined,
    battery_gte: sp.get("battery_gte") ?? undefined,
    refresh_rate_gte: sp.get("refresh_rate_gte") ?? undefined,
    verification: sp.get("verification") ?? undefined,
    sort: sp.get("sort") ?? undefined,
    page: sp.get("page") ?? undefined,
    page_size: sp.get("page_size") ?? sp.get("limit") ?? undefined,
    exclude: sp.get("exclude") ?? undefined,
  });

  if (!parsed.success) {
    return jsonError("Invalid query parameters", 400, rl.headers);
  }

  try {
    const supabase = createPublicSupabase();
    const {
      q,
      brand,
      min_price,
      max_price,
      ram_gte,
      battery_gte,
      refresh_rate_gte,
      verification,
      sort,
      page,
      page_size,
      exclude,
    } = parsed.data;

    let brandIdFilter: string | undefined;
    if (brand) {
      if (UUID_REGEX.test(brand)) {
        brandIdFilter = brand;
      } else {
        const { data: brandRow } = await supabase
          .from("brands")
          .select("id")
          .eq("slug", brand.toLowerCase())
          .maybeSingle();
        if (!brandRow) {
          return NextResponse.json(
            { items: [], page, page_size, total: 0, license: "CC BY-SA 4.0" },
            { headers: { "Cache-Control": "public, s-maxage=120", ...rl.headers } }
          );
        }
        brandIdFilter = brandRow.id;
      }
    }

    const safeQ = sanitizeUnicodeQuery(q);
    const excludeSlugs = (exclude ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const offset = (page - 1) * page_size;

    const { data: rpcRows, error: rpcError } = await supabase.rpc("search_phones_fast", {
      p_query: safeQ ?? null,
      p_brand_id: brandIdFilter ?? null,
      p_min_price: min_price ?? null,
      p_max_price: max_price ?? null,
      p_ram_gte: ram_gte ?? null,
      p_battery_gte: battery_gte ?? null,
      p_refresh_rate_gte: refresh_rate_gte ?? null,
      p_verification: verification ?? null,
      p_sort: sort,
      p_limit: page_size,
      p_offset: offset,
      p_exclude_slugs: excludeSlugs.length > 0 ? excludeSlugs : null,
    });

    if (!rpcError && Array.isArray(rpcRows)) {
      const items = rpcRows.map((row: any) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        brand: row.brand_name ?? "Unknown",
        brand_slug: row.brand_slug ?? null,
        chipset: row.chipset,
        display_size: row.display_size_inches,
        battery_mah: row.battery_capacity_mah,
        ram_gb: row.ram_gb ?? null,
        storage_gb: row.storage_gb ?? null,
        refresh_rate: row.refresh_rate,
        starting_price: row.starting_price,
        currency: row.price_currency,
        verification_status: row.verification_status,
        is_published: row.is_published,
        image_url: row.image_url ?? null,
        spec_score: computeSpecScore(row),
      }));

      return NextResponse.json(
        {
          items,
          page,
          page_size,
          total: items.length < page_size ? offset + items.length : offset + page_size + 1,
          license: "CC BY-SA 4.0",
        },
        {
          headers: {
            "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
            ...rl.headers,
          },
        }
      );
    }

    let query = supabase
      .from("phones_public")
      .select(
        "id, slug, model_name, chipset, display_size, battery_mah, ram_gb, storage_gb, refresh_rate, camera_main_mp, starting_price, currency, verification_status, is_published, created_at, brands(name, slug), phone_images(image_url, sort_order)",
        { count: "estimated" }
      );

    if (safeQ) {
      query = query.or(`model_name.ilike.%${safeQ}%,chipset.ilike.%${safeQ}%`);
    }
    if (excludeSlugs.length > 0) {
      query = query.not("slug", "in", `(${excludeSlugs.map((s) => `"${s.replace(/"/g, "")}"`).join(",")})`);
    }
    if (brandIdFilter) query = query.eq("brand_id", brandIdFilter);
    if (min_price !== undefined) query = query.gte("starting_price", min_price);
    if (max_price !== undefined) query = query.lte("starting_price", max_price);
    if (ram_gte !== undefined) query = query.gte("ram_gb", ram_gte);
    if (battery_gte !== undefined) query = query.gte("battery_mah", battery_gte);
    if (refresh_rate_gte !== undefined) query = query.gte("refresh_rate", refresh_rate_gte);
    if (verification) query = query.eq("verification_status", verification);

    if (sort === "price_asc") {
      query = query.order("starting_price", { ascending: true, nullsFirst: false });
    } else if (sort === "price_desc") {
      query = query.order("starting_price", { ascending: false, nullsFirst: false });
    } else if (sort === "battery_desc") {
      query = query.order("battery_mah", { ascending: false, nullsFirst: false });
    } else {
      query = query.order("created_at", { ascending: false });
    }

    const from = (page - 1) * page_size;
    const to = from + page_size - 1;
    const { data, error, count } = await query.range(from, to);

    if (error) {
      return jsonError("Failed to fetch phones", 500, rl.headers);
    }

    const items = (data ?? []).map((row: any) => {
      const brandObj = Array.isArray(row.brands) ? row.brands[0] : row.brands;
      const imgs = Array.isArray(row.phone_images)
        ? [...row.phone_images].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        : [];
      return {
        id: row.id,
        slug: row.slug,
        name: row.model_name,
        brand: (brandObj as { name?: string } | null)?.name ?? "Unknown",
        brand_slug: (brandObj as { slug?: string } | null)?.slug ?? null,
        chipset: row.chipset,
        display_size: row.display_size,
        battery_mah: row.battery_mah,
        ram_gb: row.ram_gb ?? null,
        storage_gb: row.storage_gb ?? null,
        refresh_rate: row.refresh_rate,
        starting_price: row.starting_price,
        currency: row.currency,
        verification_status: row.verification_status,
        is_published: row.is_published,
        image_url: imgs[0]?.image_url ?? null,
      };
    });

    return NextResponse.json(
      {
        items,
        page,
        page_size,
        total: count ?? items.length,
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
