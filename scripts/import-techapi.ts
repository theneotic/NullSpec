import dotenv from "dotenv";
import { existsSync } from "node:fs";
dotenv.config({ path: existsSync(".env.local") ? ".env.local" : ".env" });
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BASE = (process.env.TECHAPI_BASE_URL || "https://gettechapi.github.io/TechAPI/v1").replace(/\/$/, "");
const BASE_URL_OBJ = new URL(BASE);
if (BASE_URL_OBJ.protocol !== "https:") {
  throw new Error(`TECHAPI_BASE_URL must use https: (got ${BASE_URL_OBJ.protocol})`);
}
const ALLOWED_ORIGIN = BASE_URL_OBJ.origin;
const FETCH_TIMEOUT_MS = 30_000;
const MAX_RESPONSE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_DISCOVERED_URLS = 5_000;
const BATCH_SIZE = Math.max(1, Math.min(500, Number(process.env.IMPORT_BATCH_SIZE || 100)));
const MAX_RECORDS = Math.max(0, Number(process.env.IMPORT_MAX_RECORDS || 0));
const FETCH_DELAY_MS = Math.max(0, Number(process.env.IMPORT_FETCH_DELAY_MS || 150));
const MAX_RETRIES = Math.max(0, Number(process.env.IMPORT_MAX_RETRIES || 3));
const USER_AGENT = process.env.IMPORT_USER_AGENT || "NullSpecDataImporter/1.0";

type Json = Record<string, any>;

type NormalizedPhone = {
  brand: string;
  brandSlug: string;
  usedUnknownBrandFallback: boolean;
  name: string;
  modelNumber: string | null;
  slug: string;
  launchDate: string | null;
  chipset: string | null;
  displaySize: number | null;
  batteryMah: number | null;
  operatingSystem: string | null;
  startingPrice: number | null;
  priceCurrency: string | null;
  raw: Json;
  sourceUrl: string;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 110);
}

class HttpError extends Error {
  status: number;
  constructor(status: number, url: string) {
    super(`${status} ${url}`);
    this.status = status;
  }
}

/**
 * Fetches JSON with exponential backoff on transient failures (network errors,
 * HTTP 429, and 5xx). Genuine 4xx responses (e.g. 404) fail immediately.
 */
function isAllowedFetchUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && parsed.origin === ALLOWED_ORIGIN;
  } catch {
    return false;
  }
}

async function fetchJson(url: string): Promise<any> {
  if (!isAllowedFetchUrl(url)) {
    throw new Error(`Blocked off-origin or non-HTTPS URL: ${url}`);
  }
  let attempt = 0;
  while (true) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (response.ok) {
        const contentLength = Number(response.headers.get("content-length"));
        if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
          throw new Error(`Response exceeds ${MAX_RESPONSE_BYTES} byte limit: ${url}`);
        }
        const buf = await response.arrayBuffer();
        if (buf.byteLength > MAX_RESPONSE_BYTES) {
          throw new Error(`Response body exceeds ${MAX_RESPONSE_BYTES} byte limit: ${url}`);
        }
        return JSON.parse(new TextDecoder().decode(buf));
      }

      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) {
        throw new HttpError(response.status, url);
      }

      const retryAfter = Number(response.headers.get("retry-after"));
      const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 400 * Math.pow(2, attempt);
      console.warn(`Retryable HTTP ${response.status} for ${url}; retrying in ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delayMs);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      if (attempt >= MAX_RETRIES) throw error;
      const delayMs = 400 * Math.pow(2, attempt);
      console.warn(`Network error for ${url}: ${String(error)}; retrying in ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delayMs);
    }
    attempt++;
  }
}


const CURRENCY_MAP: Record<string, string> = {
  $: "USD",
  "us$": "USD",
  "usd": "USD",
  "us dollar": "USD",
  "us dollars": "USD",
  "₹": "INR",
  "rs": "INR",
  "rs.": "INR",
  "inr": "INR",
  "indian rupee": "INR",
  "€": "EUR",
  "eur": "EUR",
  "euro": "EUR",
  "£": "GBP",
  "gbp": "GBP",
  "pound": "GBP",
  "¥": "JPY",
  "jpy": "JPY",
  "cny": "CNY",
  "rmb": "CNY",
};

function normalizeCurrency(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const mapped = CURRENCY_MAP[trimmed.toLowerCase()];
  if (mapped) return mapped;
  const upper = trimmed.toUpperCase();
  return /^[A-Z]{3}$/.test(upper) ? upper : null;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function findString(obj: Json, candidates: string[]): string | null {
  for (const key of candidates) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function findNumber(obj: Json, candidates: string[]): number | null {
  for (const key of candidates) {
    const value = obj[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const match = value.replace(/,/g, "").match(/[\d.]+/);
      if (match) return Number(match[0]);
    }
  }
  return null;
}

/**
 * TechAPI has evolved its record shape over time. This mapper supports common
 * aliases and retains the full raw payload. Inspect imported samples and extend
 * this mapping to the current live schema before a production-wide import.
 */
function normalizeRecord(raw: Json, sourceUrl: string): NormalizedPhone | null {
  const detectedBrand =
    findString(raw, ["brand", "manufacturer", "company", "brand_name"]) ??
    findString(raw.brand ?? {}, ["name", "title"]);
  const usedUnknownBrandFallback = !detectedBrand;
  const brand = detectedBrand ?? "Unknown";

  const name = findString(raw, ["name", "model", "title", "device_name", "phone_name"]);
  if (!name) return null;

  const modelNumber = findString(raw, ["model_number", "modelNumber", "model", "sku"]);
  const display = raw.display ?? raw.display_specs ?? {};
  const battery = raw.battery ?? raw.battery_specs ?? {};
  const chipset = raw.chipset ?? raw.platform ?? raw.processor ?? {};

  const chipsetName =
    typeof chipset === "string"
      ? chipset
      : findString(chipset, ["name", "model", "chipset", "soc"]);

  const displaySize =
    findNumber(raw, ["display_size_inches", "display_size", "screen_size"]) ??
    findNumber(display, ["size_inches", "size", "diagonal"]);

  const batteryMah =
    findNumber(raw, ["battery_capacity_mah", "battery_capacity", "capacity_mah"]) ??
    findNumber(battery, ["capacity_mah", "capacity", "size"]);

  const launch = findString(raw, ["launch_date", "release_date", "announced"]);
  const slug = slugify(`${brand}-${name}-${modelNumber ?? ""}`) || slugify(name);
  const brandSlug = slugify(brand) || "unknown";

  const software = raw.software ?? raw.platform ?? {};
  const operatingSystem =
    findString(raw, ["operating_system", "os"]) ??
    findString(software, ["operating_system", "os"]);

  const priceObj = raw.price ?? raw.pricing ?? {};
  let startingPrice: number | null = null;
  let inferredCurrency: string | null = null;

  const priceCandidates: Array<[Json, string, string | null]> = [
    [raw, "starting_price", null],
    [raw, "launch_price", null],
    [raw, "price_usd", "USD"],
    [raw, "price_inr", "INR"],
    [priceObj, "amount", null],
    [priceObj, "starting", null],
    [priceObj, "launch", null],
    [priceObj, "usd", "USD"],
    [priceObj, "inr", "INR"],
  ];

  for (const [obj, key, defaultCurr] of priceCandidates) {
    const val = findNumber(obj, [key]);
    if (val != null) {
      startingPrice = val;
      inferredCurrency = defaultCurr;
      break;
    }
  }

  const rawCurrency =
    findString(raw, ["price_currency", "currency"]) ??
    findString(priceObj, ["currency"]);
  const priceCurrency = normalizeCurrency(rawCurrency) ?? inferredCurrency;

  return {
    brand,
    brandSlug,
    usedUnknownBrandFallback,
    name,
    modelNumber,
    slug,
    launchDate: launch && /^\d{4}-\d{2}-\d{2}$/.test(launch) ? launch : null,
    chipset: chipsetName,
    displaySize,
    batteryMah,
    operatingSystem,
    startingPrice,
    priceCurrency,
    raw,
    sourceUrl,
  };
}

let urlCapWarned = false;

function tryAddDiscoveredUrl(raw: string, currentUrl: string, found: Set<string>) {
  if (found.size >= MAX_DISCOVERED_URLS) {
    if (!urlCapWarned) {
      urlCapWarned = true;
      console.warn(`Discovered URL cap (${MAX_DISCOVERED_URLS}) reached; ignoring additional URLs.`);
    }
    return;
  }
  try {
    const resolved = new URL(raw, currentUrl).toString();
    if (!isAllowedFetchUrl(resolved)) {
      console.warn(`Skipping off-origin or non-HTTPS manifest URL: ${resolved}`);
      return;
    }
    found.add(resolved);
  } catch {}
}

async function discoverJsonUrls(value: any, currentUrl: string, found: Set<string>, depth = 0) {
  if (depth > 5 || value == null || found.size >= MAX_DISCOVERED_URLS) return;
  if (typeof value === "string") {
    if (value.endsWith(".json")) tryAddDiscoveredUrl(value, currentUrl, found);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) await discoverJsonUrls(item, currentUrl, found, depth + 1);
    return;
  }
  if (typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "string" && /url|file|path|href|index|download/i.test(key) && item.endsWith(".json")) {
        tryAddDiscoveredUrl(item, currentUrl, found);
      } else {
        await discoverJsonUrls(item, currentUrl, found, depth + 1);
      }
    }
  }
}

async function extractRecords(value: any): Promise<Json[]> {
  if (Array.isArray(value)) return value.filter((x) => x && typeof x === "object");
  if (!value || typeof value !== "object") return [];
  for (const key of ["data", "phones", "smartphones", "devices", "records", "items", "results"]) {
    if (Array.isArray(value[key])) return value[key].filter((x: any) => x && typeof x === "object");
  }
  if (findString(value, ["name", "model", "title", "device_name"])) return [value];
  return Object.values(value).filter((x: any) => x && typeof x === "object" && !Array.isArray(x)) as Json[];
}

/**
 * Batch-upserts brands, phones, and phone_sources in 3 bulk requests per chunk
 * instead of 3 sequential requests per device.
 */
async function flushBatch(
  supabase: SupabaseClient,
  batch: NormalizedPhone[],
  brandCache: Map<string, string>
): Promise<number> {
  if (batch.length === 0) return 0;

  // Deduplicate phones by slug within the batch (Postgres rejects duplicate conflict targets in one upsert)
  const dedupedBySlug = new Map<string, NormalizedPhone>();
  for (const item of batch) {
    dedupedBySlug.set(item.slug, item);
  }
  const uniqueItems = [...dedupedBySlug.values()];

  // 1. Upsert any brands not yet cached
  const missingBrands = new Map<string, { name: string; slug: string }>();
  for (const item of uniqueItems) {
    if (!brandCache.has(item.brandSlug)) {
      missingBrands.set(item.brandSlug, { name: item.brand, slug: item.brandSlug });
    }
  }

  if (missingBrands.size > 0) {
    const { data: brandRows, error: brandError } = await supabase
      .from("brands")
      .upsert([...missingBrands.values()], { onConflict: "slug" })
      .select("id, slug");
    if (brandError) throw brandError;
    for (const row of brandRows ?? []) {
      brandCache.set(row.slug, row.id);
    }
  }

  // 2. Preserve admin-verified records: chunk .in("slug", ...) to avoid PostgREST URL length limits
  const protectedSlugs = new Map<string, string>();
  const slugChunks = chunkArray(
    uniqueItems.map((i) => i.slug),
    50
  );
  for (const chunk of slugChunks) {
    const { data: existingRows, error: existingErr } = await supabase
      .from("phones")
      .select("id, slug, verification_status")
      .in("slug", chunk);
    if (existingErr) throw existingErr;
    for (const row of existingRows ?? []) {
      if (row.verification_status === "verified" || row.verification_status === "reported") {
        protectedSlugs.set(row.slug, row.id);
      }
    }
  }

  const nowIso = new Date().toISOString();
  const writableItems = uniqueItems.filter((item) => !protectedSlugs.has(item.slug));
  const phoneIdBySlug = new Map<string, string>(protectedSlugs);

  if (writableItems.length > 0) {
    const phoneRows = writableItems.map((item) => ({
      brand_id: brandCache.get(item.brandSlug) ?? null,
      provider_record_id: item.modelNumber ?? item.slug,
      slug: item.slug,
      name: item.name,
      model_number: item.modelNumber,
      launch_date: item.launchDate,
      chipset: item.chipset,
      display_size_inches: item.displaySize,
      battery_capacity_mah: item.batteryMah,
      operating_system: item.operatingSystem,
      starting_price: item.startingPrice,
      price_currency: item.priceCurrency,
      specifications: item.raw,
      source_payload: item.raw,
      verification_status: "unverified" as const,
      source_license: "CC BY-SA 4.0",
      updated_at: nowIso,
    }));

    const { data: upsertedPhones, error: phoneError } = await supabase
      .from("phones")
      .upsert(phoneRows, { onConflict: "slug" })
      .select("id, slug");
    if (phoneError) throw phoneError;

    for (const row of upsertedPhones ?? []) {
      phoneIdBySlug.set(row.slug, row.id);
    }
  }

  // 3. Batch upsert phone_sources for writable (unverified) phones only.
  // For protected (verified/reported) phones, only bump last_checked_at so we
  // never reset their source verification_status back to "unverified".
  const sourceMap = new Map<string, Record<string, unknown>>();
  for (const item of writableItems) {
    const phoneId = phoneIdBySlug.get(item.slug);
    if (!phoneId) continue;
    const key = `${phoneId}|TechAPI|${item.sourceUrl}`;
    sourceMap.set(key, {
      phone_id: phoneId,
      provider: "TechAPI",
      source_url: item.sourceUrl,
      source_license: "CC BY-SA 4.0",
      verification_status: "unverified",
      last_checked_at: nowIso,
      raw_payload: {},
    });
  }

  if (sourceMap.size > 0) {
    const { error: sourceError } = await supabase
      .from("phone_sources")
      .upsert([...sourceMap.values()], { onConflict: "phone_id,provider,source_url" });
    if (sourceError) throw sourceError;
  }

  if (protectedSlugs.size > 0) {
    const protectedPhoneIds = [...protectedSlugs.values()];
    for (const idChunk of chunkArray(protectedPhoneIds, 50)) {
      const { error: touchError } = await supabase
        .from("phone_sources")
        .update({ last_checked_at: nowIso })
        .in("phone_id", idChunk)
        .eq("provider", "TechAPI");
      if (touchError) throw touchError;
    }
  }

  return writableItems.length;
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const brandCache = new Map<string, string>();
  let buffer: NormalizedPhone[] = [];
  let imported = 0;
  let unknownBrandCount = 0;

  async function enqueue(item: NormalizedPhone) {
    if (item.usedUnknownBrandFallback) {
      unknownBrandCount++;
      if (unknownBrandCount <= 10) {
        console.warn(`[brand-fallback] "${item.name}" defaulted to "Unknown" brand (source: ${item.sourceUrl})`);
      }
    }
    buffer.push(item);
    if (buffer.length >= BATCH_SIZE) {
      const count = await flushBatch(supabase, buffer, brandCache);
      imported += count;
      buffer = [];
      console.log(`Upserted ${imported} records`);
    }
  }

  console.log(`Discovering TechAPI manifests from ${BASE} (batch=${BATCH_SIZE}, delay=${FETCH_DELAY_MS}ms)`);
  const index = await fetchJson(`${BASE}/index.json`);
  const urls = new Set<string>();
  await discoverJsonUrls(index, `${BASE}/index.json`, urls);

  for (const path of ["smartphones/index.json", "smartphones/search.json", "smartphones/all/index.json"]) {
    if (MAX_RECORDS && imported + buffer.length >= MAX_RECORDS) break;
    try {
      if (FETCH_DELAY_MS) await sleep(FETCH_DELAY_MS);
      const manifest = await fetchJson(`${BASE}/${path}`);
      await discoverJsonUrls(manifest, `${BASE}/${path}`, urls);
      const records = await extractRecords(manifest);
      for (const record of records) {
        if (MAX_RECORDS && imported + buffer.length >= MAX_RECORDS) break;
        const normalized = normalizeRecord(record, `${BASE}/${path}`);
        if (normalized) await enqueue(normalized);
      }
    } catch (error) {
      console.warn(`Optional manifest unavailable: ${path}`, String(error));
    }
  }

  const candidates = [...urls].filter((url) => /smartphone/i.test(url));
  console.log(`Discovered ${candidates.length} candidate JSON files.`);

  for (const url of candidates) {
    if (MAX_RECORDS && imported + buffer.length >= MAX_RECORDS) break;
    try {
      if (FETCH_DELAY_MS) await sleep(FETCH_DELAY_MS);
      const payload = await fetchJson(url);
      const records = await extractRecords(payload);
      for (const raw of records) {
        if (MAX_RECORDS && imported + buffer.length >= MAX_RECORDS) break;
        const normalized = normalizeRecord(raw, url);
        if (!normalized) continue;
        await enqueue(normalized);
      }
    } catch (error) {
      console.warn(`Skipped ${url}: ${String(error)}`);
    }
  }

  if (buffer.length > 0) {
    imported += await flushBatch(supabase, buffer, brandCache);
    buffer = [];
  }

  console.log(`Import finished. Upserted ${imported} device records.`);
  if (unknownBrandCount > 0) {
    console.warn(
      `Warning: ${unknownBrandCount} record(s) fell back to brand "Unknown". Inspect source_payload and update normalizeRecord() if TechAPI's schema changed.`
    );
  }
  console.log("Review imported samples and source mappings before treating data as verified.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
