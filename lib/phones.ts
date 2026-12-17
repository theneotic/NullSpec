import { createPublicSupabase } from "@/lib/supabase/server";
import type { PhoneSummary } from "@/types/phone";

export type GetPhonesOptions = {
  query?: string;
  brandSlug?: string;
  sort?: "recent" | "name";
  limit?: number;
};

export async function getPhones(options: GetPhonesOptions = {}): Promise<PhoneSummary[]> {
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
      "id, slug, name, brand:brands(name), chipset, display_size_inches, battery_capacity_mah, starting_price, price_currency, verification_status"
    )
    .order(sort === "recent" ? "created_at" : "name", { ascending: sort !== "recent" })
    .limit(limit);

  if (query) request = request.ilike("name", `%${query}%`);
  if (brandId) request = request.eq("brand_id", brandId);

  const { data, error } = await request;
  if (error) {
    console.error("Phone query failed:", error.message);
    return [];
  }

  return (data ?? []).map((row: any) => ({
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
  }));
}

export async function getPhoneBySlug(slug: string) {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase
    .from("phones")
    .select(
      "id, slug, name, model_number, launch_date, status, chipset, display_size_inches, battery_capacity_mah, starting_price, price_currency, operating_system, specifications, verification_status, source_license, updated_at, created_at, brand:brands(name), phone_sources(provider, source_url, source_license, verification_status, last_checked_at)"
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
