import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRateLimitHeaders, jsonError } from "@/lib/api-utils";
import { createPublicSupabase } from "@/lib/supabase/server";

const querySchema = z.object({
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(24),
});

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = getRateLimitHeaders(ip);
  if (rl.limited) {
    return jsonError("Too many requests", 429, rl.headers);
  }

  const parsed = querySchema.safeParse({
    q: req.nextUrl.searchParams.get("q") ?? undefined,
    page: req.nextUrl.searchParams.get("page") ?? undefined,
    page_size: req.nextUrl.searchParams.get("page_size") ?? undefined,
  });

  if (!parsed.success) {
    return jsonError("Invalid query parameters", 400, rl.headers);
  }

  try {
    const supabase = createPublicSupabase();
    const { q, page, page_size } = parsed.data;
    const from = (page - 1) * page_size;
    const to = from + page_size - 1;

    let query = supabase
      .from("brands")
      .select("id, name, slug, phones(count)", { count: "exact" })
      .order("name", { ascending: true })
      .range(from, to);

    if (q) {
      query = query.ilike("name", `%${q}%`);
    }

    const { data, error, count } = await query;
    if (error) {
      return jsonError("Failed to fetch brands", 500, rl.headers);
    }

    const items = (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      device_count: Array.isArray(row.phones) ? Number(row.phones[0]?.count ?? 0) : 0,
    }));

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
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
          ...rl.headers,
        },
      }
    );
  } catch {
    return jsonError("Database unavailable", 503, rl.headers);
  }
}
