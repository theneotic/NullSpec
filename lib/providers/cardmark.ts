/**
 * Optional benchmark adapter. Confirm current endpoints, key access,
 * attribution and usage terms at https://cardmark.net/api/.
 */
export async function getCardmarkModels() {
  const key = process.env.CARDMARK_API_KEY;
  if (!key) throw new Error("CARDMARK_API_KEY is not configured.");
  const base = (process.env.CARDMARK_BASE_URL || "https://cardmark.net/api/v1").replace(/\/$/, "");
  const response = await fetch(`${base}/models.json`, {
    headers: { "X-API-Key": key },
    cache: "no-store"
  });
  if (!response.ok) throw new Error(`CARDMARK returned ${response.status}`);
  return response.json();
}
