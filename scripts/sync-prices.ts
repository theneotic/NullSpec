import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { getEnabledRetailerAdapters } from "../lib/providers/retailers";

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  const adapters = getEnabledRetailerAdapters();
  if (!adapters.length) {
    console.log("No retailer adapters configured. Set Amazon Creators or Flipkart Affiliate credentials to enable.");
    return;
  }

  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Math.min(Number(limitArg.split("=")[1]) || 50, 200) : 50;

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: phones, error } = await supabase
    .from("phones")
    .select("id, slug, model_name, brands(name)")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to fetch phones:", error.message);
    process.exit(1);
  }

  let updated = 0;

  for (const phone of phones ?? []) {
    const brandName = Array.isArray(phone.brands)
      ? phone.brands[0]?.name ?? ""
      : (phone.brands as { name?: string } | null)?.name ?? "";

    for (const adapter of adapters) {
      const quote = await adapter.fetchQuote({
        slug: phone.slug,
        modelName: phone.model_name,
        brand: brandName,
      });

      if (!quote) continue;

      const { data: existing } = await supabase
        .from("prices")
        .select("id, price")
        .eq("phone_id", phone.id)
        .eq("retailer_id", quote.retailer_id)
        .eq("region_code", quote.region_code)
        .maybeSingle();

      await supabase.from("prices").upsert(
        {
          id: existing?.id,
          phone_id: phone.id,
          retailer_id: quote.retailer_id,
          retailer_name: quote.retailer_name,
          region_code: quote.region_code,
          currency: quote.currency,
          price: quote.price,
          affiliate_url: quote.affiliate_url,
          checked_at: quote.checked_at,
          is_stale: quote.is_stale,
        },
        { onConflict: "id" }
      );

      if (!existing || Number(existing.price) !== quote.price) {
        await supabase.from("price_history").insert({
          phone_id: phone.id,
          retailer_id: quote.retailer_id,
          region_code: quote.region_code,
          currency: quote.currency,
          price: quote.price,
          recorded_at: quote.checked_at,
        });
      }

      updated++;
    }
  }

  console.log(`Price sync complete. updated=${updated}`);
}

main().catch((err) => {
  console.error("Price sync failed:", err);
  process.exit(1);
});
