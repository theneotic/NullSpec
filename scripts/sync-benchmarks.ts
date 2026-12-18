import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { getCardmarkModels } from "../lib/providers/cardmark";

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  const dryRun = process.argv.includes("--dry-run");
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Math.min(Number(limitArg.split("=")[1]) || 50, 500) : 50;

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: phones, error } = await supabase
    .from("phones")
    .select("id, slug, model_name")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to load phones:", error.message);
    process.exit(1);
  }

  let updated = 0;
  let skipped = 0;

  type BenchmarkEntry = { suite: string; version: string; score: number; measured_at?: string };
  const cardmarkModels = await getCardmarkModels();
  const bySlug = new Map<string, BenchmarkEntry[]>(
    (cardmarkModels ?? []).map((m: { slug?: string; benchmarks?: BenchmarkEntry[] }) => [
      m.slug ?? "",
      m.benchmarks ?? [],
    ])
  );

  for (const phone of phones ?? []) {
    const entries = bySlug.get(phone.slug) ?? [];
    if (!entries.length) {
      skipped++;
      continue;
    }

    if (dryRun) {
      console.log(`[dry-run] Would upsert ${entries.length} benchmarks for ${phone.slug}`);
      updated++;
      continue;
    }

    for (const entry of entries) {
      await supabase.from("benchmarks").upsert(
        {
          phone_id: phone.id,
          benchmark_name: entry.suite,
          suite_version: entry.version,
          score: entry.score,
          measured_at: entry.measured_at,
        },
        { onConflict: "phone_id,benchmark_name" }
      );
    }
    updated++;
  }

  console.log(`Benchmark sync complete. updated=${updated}, skipped=${skipped}, dryRun=${dryRun}`);
}

main().catch((err) => {
  console.error("Benchmark sync failed:", err);
  process.exit(1);
});
