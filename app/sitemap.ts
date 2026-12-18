import type { MetadataRoute } from "next";
import { createPublicSupabase } from "@/lib/supabase/server";

export const revalidate = 3600;

function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl().replace(/\/+$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/phones`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/brands`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/compare`, changeFrequency: "weekly", priority: 0.8 },
  ];

  try {
    const supabase = createPublicSupabase();
    const [{ data: phones }, { data: brands }] = await Promise.all([
      supabase
        .from("phones_public")
        .select("slug, updated_at")
        .eq("is_published", true)
        .limit(2000),
      supabase.from("brands").select("slug").limit(500),
    ]);

    for (const phone of phones ?? []) {
      entries.push({
        url: `${baseUrl}/phones/${phone.slug}`,
        lastModified: phone.updated_at ? new Date(phone.updated_at) : undefined,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }

    for (const brand of brands ?? []) {
      entries.push({
        url: `${baseUrl}/phones?brand=${encodeURIComponent(brand.slug)}`,
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
  } catch {
    // Return static routes if DB is unavailable at build time
  }

  return entries;
}
