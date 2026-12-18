import { unstable_cache } from "next/cache";
import { createPublicSupabase } from "@/lib/supabase/server";
import { computeSpecScore } from "@/lib/comparison";
import type { PhoneSummary } from "@/types/phone";

export type GetPhonesOptions = {
  query?: string;
  brandSlug?: string;
  sort?: "recent" | "name" | "price_asc" | "price_desc" | "battery_desc";
  limit?: number;
};

async function fetchPhonesUncached(options: GetPhonesOptions = {}): Promise<PhoneSummary[]> {
  let supabase;
  try {
    supabase = createPublicSupabase();
  } catch {
    return [];
  }

  const { query, brandSlug, sort = "name", limit = 40 } = options;

  let brandId: string | null = null;
  if (brandSlug) {
    const { data: brandRow } = await supabase
      .from("brands")
      .select("id")
      .eq("slug", brandSlug)
      .maybeSingle();
    if (!brandRow) return [];
    brandId = brandRow.id;
  }

  let request = supabase
    .from("phones")
    .select(
      "id, slug, name, brand:brands(name), chipset, display_size_inches, battery_capacity_mah, starting_price, price_currency, verification_status, phone_images(image_url, sort_order)"
    );

  if (sort === "recent") request = request.order("created_at", { ascending: false });
  else if (sort === "price_asc") request = request.order("starting_price", { ascending: true, nullsFirst: false });
  else if (sort === "price_desc") request = request.order("starting_price", { ascending: false, nullsFirst: false });
  else if (sort === "battery_desc") request = request.order("battery_capacity_mah", { ascending: false, nullsFirst: false });
  else request = request.order("name", { ascending: true });

  request = request.limit(limit);

  if (query) request = request.ilike("name", `%${query}%`);
  if (brandId) request = request.eq("brand_id", brandId);

  const { data, error } = await request;
  if (error) {
    console.error("Phone query failed:", error.message);
    return [];
  }

  return (data ?? []).map((row: any) => {
    const images = Array.isArray(row.phone_images)
      ? [...row.phone_images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      : [];
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      brand: Array.isArray(row.brand)
        ? row.brand[0]?.name ?? "Unknown brand"
        : row.brand?.name ?? "Unknown brand",
      chipset: row.chipset,
      display_size: row.display_size_inches,
      battery_mah: row.battery_capacity_mah,
      starting_price: row.starting_price,
      currency: row.price_currency,
      verification_status: row.verification_status,
      image_url: images[0]?.image_url ?? null,
      spec_score: computeSpecScore(row),
    };
  });
}

export const getPhones = unstable_cache(
  fetchPhonesUncached,
  ["phones-list"],
  { revalidate: 120, tags: ["phones"] }
);

async function fetchPhoneBySlugUncached(slug: string) {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase
    .from("phones")
    .select(
      "id, slug, name, model_number, launch_date, status, chipset, display_size_inches, battery_capacity_mah, starting_price, price_currency, operating_system, specifications, verification_status, source_license, updated_at, created_at, brand:brands(name), phone_sources(provider, source_url, source_license, verification_status, last_checked_at), phone_images(image_url, image_type, attribution, license, sort_order), phone_variants(id, model_number, region, ram_gb, storage_gb, color)"
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  // On-demand hydration if the row only has a shallow TechAPI stub ({ url, name, slug })
  const stubUrl = (data.specifications as Record<string, unknown> | null)?.url;
  if (!data.chipset && typeof stubUrl === "string" && stubUrl.startsWith("https://gettechapi.github.io/TechAPI/")) {
    try {
      const res = await fetch(stubUrl, { next: { revalidate: 3600 } });
      if (res.ok) {
        const detail = await res.json();
        const ramGb = detail.ram_gb ?? detail.variant?.memory?.ram_gb ?? null;
        const storageGb =
          (Array.isArray(detail.storage_options_gb) ? detail.storage_options_gb[0] : null) ??
          detail.variant?.memory?.storage_gb ??
          null;
        return {
          ...data,
          chipset: detail.soc?.name ?? data.chipset,
          display_size_inches: detail.display?.size_inch ?? data.display_size_inches,
          battery_capacity_mah: detail.battery_mah ?? data.battery_capacity_mah,
          operating_system: detail.os ?? data.operating_system,
          launch_date: detail.release_date ?? data.launch_date,
          starting_price: detail.msrp_usd ?? data.starting_price,
          price_currency: detail.msrp_usd != null ? "USD" : data.price_currency,
          brand: detail.brand?.name ? { name: detail.brand.name } : data.brand,
          specifications: detail,
          phone_variants:
            data.phone_variants?.length > 0
              ? data.phone_variants
              : ramGb || storageGb
                ? [
                    {
                      id: "hydrated",
                      model_number: Array.isArray(detail.model_numbers) ? detail.model_numbers[0] ?? null : null,
                      region: detail.variant?.region ?? detail.variant?.market_country ?? null,
                      ram_gb: ramGb,
                      storage_gb: storageGb,
                      color: null,
                    },
                  ]
                : [],
        };
      }
    } catch {}
  }

  return data;
}

export const getPhoneBySlug = unstable_cache(
  fetchPhoneBySlugUncached,
  ["phone-by-slug"],
  { revalidate: 300, tags: ["phones"] }
);
