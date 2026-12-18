import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const CONCURRENCY = Math.max(1, Math.min(40, Number(process.env.ENRICH_CONCURRENCY || 25)));
const LIMIT = Math.max(1, Number(process.env.ENRICH_LIMIT || 500));

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "unknown";
}

async function fetchDetail(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "NullSpecEnricher/1.0" } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const brandCache = new Map<string, string>();

  const { data: rows, error } = await supabase
    .from("phones")
    .select("id, slug, name, specifications")
    .is("chipset", null)
    .not("specifications->>url", "is", null)
    .order("created_at", { ascending: false })
    .limit(LIMIT);

  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) {
    console.log("No unenriched phones found.");
    return;
  }

  console.log(`Enriching ${rows.length} phones (concurrency=${CONCURRENCY})...`);
  let updated = 0;
  let imagesAdded = 0;
  let variantsAdded = 0;

  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    const chunk = rows.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      chunk.map(async (row) => {
        const url = (row.specifications as Record<string, unknown> | null)?.url;
        if (typeof url !== "string" || !url.startsWith("https://gettechapi.github.io/TechAPI/")) {
          return null;
        }
        const detail = await fetchDetail(url);
        return detail ? { row, detail } : null;
      })
    );

    for (const item of results) {
      if (!item) continue;
      const { row, detail } = item;

      // Brand upsert
      let brandId: string | null = null;
      const brandName = detail.brand?.name;
      if (typeof brandName === "string" && brandName.trim()) {
        const bSlug = detail.brand?.slug || slugify(brandName);
        if (brandCache.has(bSlug)) {
          brandId = brandCache.get(bSlug)!;
        } else {
          const { data: bRow } = await supabase
            .from("brands")
            .upsert({ name: brandName.trim(), slug: bSlug, country: detail.brand?.country ?? null }, { onConflict: "slug" })
            .select("id")
            .single();
          if (bRow) {
            brandId = bRow.id;
            brandCache.set(bSlug, bRow.id);
          }
        }
      }

      const mainCam = Array.isArray(detail.cameras)
        ? detail.cameras.find((c: any) => c.type === "main")?.mp ?? detail.cameras[0]?.mp ?? null
        : null;
      const ramGb = detail.ram_gb ?? detail.variant?.memory?.ram_gb ?? null;
      const storageGb =
        (Array.isArray(detail.storage_options_gb) ? detail.storage_options_gb[0] : null) ??
        detail.variant?.memory?.storage_gb ??
        null;

      const patch: Record<string, unknown> = {
        chipset: detail.soc?.name ?? null,
        display_size_inches: detail.display?.size_inch ?? null,
        battery_capacity_mah: detail.battery_mah ?? null,
        operating_system: detail.os ?? null,
        launch_date: detail.release_date ?? null,
        starting_price: detail.msrp_usd ?? null,
        price_currency: detail.msrp_usd != null ? "USD" : null,
        ram_gb: ramGb,
        storage_gb: storageGb,
        camera_main_mp: mainCam,
        specifications: detail,
      };
      if (brandId) patch.brand_id = brandId;

      const { error: updErr } = await supabase.from("phones").update(patch).eq("id", row.id);
      if (!updErr) updated++;

      // Variants
      if (ramGb || storageGb || detail.variant?.region) {
        const { error: varErr } = await supabase.from("phone_variants").upsert(
          {
            phone_id: row.id,
            model_number: Array.isArray(detail.model_numbers) ? detail.model_numbers[0] ?? null : null,
            region: detail.variant?.region ?? detail.variant?.market_country ?? null,
            ram_gb: ramGb,
            storage_gb: storageGb,
            color: null,
          },
          { onConflict: "phone_id,model_number,region,ram_gb,storage_gb,color" }
        );
        if (!varErr) variantsAdded++;
      }

      // Images
      const imgUrls: string[] = [];
      if (typeof detail.image_url === "string" && detail.image_url.startsWith("http")) {
        imgUrls.push(detail.image_url);
      }
      if (Array.isArray(detail.images)) {
        for (const img of detail.images) {
          const u = typeof img === "string" ? img : img?.url ?? img?.image_url;
          if (typeof u === "string" && u.startsWith("http") && !imgUrls.includes(u)) {
            imgUrls.push(u);
          }
        }
      }
      if (imgUrls.length > 0) {
        const imgRows = imgUrls.map((u, idx) => ({
          phone_id: row.id,
          image_url: u,
          image_type: idx === 0 ? "primary" : "gallery",
          attribution: detail.image_attribution ?? "TechAPI",
          license: detail.image_license ?? "CC BY-SA 4.0",
          sort_order: idx,
        }));
        const { error: imgErr } = await supabase.from("phone_images").insert(imgRows);
        if (!imgErr) imagesAdded += imgRows.length;
      }
    }
    console.log(`Progress: ${Math.min(i + CONCURRENCY, rows.length)}/${rows.length} (updated=${updated}, variants=${variantsAdded}, images=${imagesAdded})`);
  }

  console.log(`Done! updated=${updated}, variants=${variantsAdded}, images=${imagesAdded}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
