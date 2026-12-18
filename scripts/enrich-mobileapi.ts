import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { searchMobileApi } from "../lib/providers/mobileapi";

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  const dryRun = process.argv.includes("--dry-run");
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  if (!limitArg && !dryRun) {
    console.error("Refusing to run without explicit --limit=<N> or --dry-run to protect MobileAPI.dev quota.");
    process.exit(1);
  }

  const limit = limitArg ? Math.min(Math.max(Number(limitArg.split("=")[1]) || 1, 1), 25) : 5;
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: phones, error } = await supabase
    .from("phones")
    .select("id, slug, model_name")
    .is("chipset", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to query phones:", error.message);
    process.exit(1);
  }

  let enriched = 0;
  let skipped = 0;

  for (const phone of phones ?? []) {
    if (dryRun) {
      console.log(`[dry-run] Would query MobileAPI.dev for ${phone.slug}`);
      enriched++;
      continue;
    }

    const results = await searchMobileApi(phone.model_name);
    const details = Array.isArray(results) ? results[0] : null;
    if (!details) {
      skipped++;
      continue;
    }

    await supabase
      .from("phones")
      .update({
        chipset: details.chipset ?? undefined,
        battery_mah: details.battery_mah ?? undefined,
        display_size: details.display_size ?? undefined,
      })
      .eq("id", phone.id);

    enriched++;
  }

  console.log(`MobileAPI enrichment complete. enriched=${enriched}, skipped=${skipped}, dryRun=${dryRun}`);
}

main().catch((err) => {
  console.error("MobileAPI enrichment failed:", err);
  process.exit(1);
});
