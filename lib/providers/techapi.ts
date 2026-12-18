const BASE = (process.env.TECHAPI_BASE_URL || "https://gettechapi.github.io/TechAPI/v1").replace(/\/$/, "");

export function assertSafeTechApiUrl(targetUrl: string, baseUrl = BASE): URL {
  const base = new URL(baseUrl);
  const parsed = new URL(targetUrl, baseUrl);
  if (parsed.protocol !== "https:") {
    throw new Error(`Rejected non-HTTPS TechAPI URL: ${parsed.protocol}`);
  }
  if (parsed.origin !== base.origin) {
    throw new Error(`Rejected off-origin TechAPI URL: ${parsed.origin}`);
  }
  return parsed;
}

export async function fetchTechApiJson(path: string): Promise<unknown> {
  const safePath = path.replace(/^\/+/, "");
  const target = assertSafeTechApiUrl(`${BASE}/${safePath}`);
  const response = await fetch(target.toString(), {
    headers: { "User-Agent": process.env.IMPORT_USER_AGENT || "SpecGridDataImporter/1.0" },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`TechAPI ${safePath}: HTTP ${response.status}`);
  return response.json();
}

export { BASE as TECHAPI_BASE };
