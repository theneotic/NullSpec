const BASE = (process.env.TECHAPI_BASE_URL || "https://gettechapi.github.io/TechAPI/v1").replace(/\/$/, "");

export async function fetchTechApiJson(path: string): Promise<unknown> {
  const safePath = path.replace(/^\/+/, "");
  const response = await fetch(`${BASE}/${safePath}`, {
    headers: { "User-Agent": process.env.IMPORT_USER_AGENT || "NullSpecDataImporter/1.0" },
    cache: "no-store"
  });
  if (!response.ok) throw new Error(`TechAPI ${safePath}: HTTP ${response.status}`);
  return response.json();
}

export { BASE as TECHAPI_BASE };
