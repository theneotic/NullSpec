/**
 * Optional enrichment adapter. Check https://mobileapi.dev and its current
 * documentation/plan before enabling. Do not assume a free tier permits
 * commercial redistribution. Exact endpoint paths can change.
 */
export async function searchMobileApi(query: string) {
  const key = process.env.MOBILEAPI_KEY;
  if (!key) throw new Error("MOBILEAPI_KEY is not configured.");
  const base = (process.env.MOBILEAPI_BASE_URL || "https://api.mobileapi.dev").replace(/\/$/, "");
  const url = new URL(`${base}/devices/search/`);
  url.searchParams.set("name", query);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${key}` },
    cache: "no-store"
  });
  if (!response.ok) throw new Error(`MobileAPI returned ${response.status}`);
  return response.json();
}
