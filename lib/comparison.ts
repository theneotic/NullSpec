import type { ComparisonPhone } from "@/types/phone";

export type WinnerRule = "higher" | "lower" | "none";

export type ComparisonCell = {
  display: string;
  numeric: number | null;
  isWinner: boolean;
  isEmpty: boolean;
};

export type ComparisonRow = {
  key: string;
  label: string;
  category: string;
  rule: WinnerRule;
  cells: ComparisonCell[];
  hasDifference: boolean;
  allEmpty: boolean;
};

export type ComparisonSection = {
  title: string;
  rows: ComparisonRow[];
};

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as JsonRecord;
  }
  return {};
}

function getNested(obj: JsonRecord, path: string): unknown {
  let current: unknown = obj;
  for (const part of path.split(".")) {
    if (!current || typeof current !== "object" || Array.isArray(current)) return undefined;
    current = (current as JsonRecord)[part];
  }
  return current;
}

function pickString(specs: JsonRecord, paths: string[]): string | null {
  for (const path of paths) {
    const val = getNested(specs, path);
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (Array.isArray(val) && val.length > 0) {
      const joined = val
        .map((item) => {
          if (typeof item === "string" || typeof item === "number") return String(item);
          if (item && typeof item === "object") {
            const rec = item as JsonRecord;
            return rec.name ?? rec.label ?? rec.megapixels ?? rec.resolution ?? "";
          }
          return "";
        })
        .filter(Boolean)
        .join(", ");
      if (joined) return joined;
    }
  }
  return null;
}

function pickNumber(specs: JsonRecord, paths: string[], takeMax = false): number | null {
  for (const path of paths) {
    const val = getNested(specs, path);
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const matches = val.replace(/,/g, "").match(/\d+(\.\d+)?/g);
      if (matches && matches.length > 0) {
        const nums = matches.map(Number).filter(Number.isFinite);
        if (nums.length > 0) return takeMax ? Math.max(...nums) : nums[0];
      }
    }
  }
  return null;
}

function pickBoolean(specs: JsonRecord, paths: string[]): boolean | null {
  for (const path of paths) {
    const val = getNested(specs, path);
    if (typeof val === "boolean") return val;
    if (typeof val === "string") {
      const lower = val.trim().toLowerCase();
      if (["yes", "true", "supported", "1"].includes(lower)) return true;
      if (["no", "false", "none", "0"].includes(lower)) return false;
    }
  }
  return null;
}

function formatPrice(amount: number | null, currency: string | null): string {
  if (amount == null) return "—";
  if (!currency || !currency.trim()) return `${amount.toLocaleString()} (currency unknown)`;
  const code = currency.trim().toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString()}`;
  }
}

function formatIsoDate(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!parts) return iso;
  const [, y, m, d] = parts;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function extractRamGb(phone: ComparisonPhone): { display: string; numeric: number | null } {
  const variantRams = phone.variants
    .map((v) => v.ram_gb)
    .filter((v): v is number => typeof v === "number" && v > 0);
  if (variantRams.length) {
    const unique = [...new Set(variantRams)].sort((a, b) => a - b);
    return {
      display: unique.map((r) => `${r} GB`).join(" / "),
      numeric: Math.max(...unique),
    };
  }
  const specs = asRecord(phone.specifications);
  const raw = getNested(specs, "performance.ram_gb") ?? getNested(specs, "memory.ram_gb") ?? getNested(specs, "ram_gb") ?? getNested(specs, "ram");
  if (Array.isArray(raw)) {
    const nums = raw.map((x) => Number(String(x).match(/\d+/)?.[0])).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length) {
      const unique = [...new Set(nums)].sort((a, b) => a - b);
      return { display: unique.map((n) => `${n} GB`).join(" / "), numeric: Math.max(...unique) };
    }
  }
  const num = pickNumber(specs, ["performance.ram_gb", "memory.ram_gb", "variant.memory.ram_gb", "ram_gb", "ram"]);
  if (num != null) return { display: `${num} GB`, numeric: num };
  return { display: "—", numeric: null };
}

function extractStorageGb(phone: ComparisonPhone): { display: string; numeric: number | null } {
  const variantStorage = phone.variants
    .map((v) => v.storage_gb)
    .filter((v): v is number => typeof v === "number" && v > 0);
  if (variantStorage.length) {
    const unique = [...new Set(variantStorage)].sort((a, b) => a - b);
    return {
      display: unique.map((s) => (s >= 1024 ? `${s / 1024} TB` : `${s} GB`)).join(" / "),
      numeric: Math.max(...unique),
    };
  }
  const specs = asRecord(phone.specifications);
  const raw =
    getNested(specs, "storage_options_gb") ??
    getNested(specs, "performance.storage_gb") ??
    getNested(specs, "memory.storage_gb") ??
    getNested(specs, "variant.memory.storage_gb") ??
    getNested(specs, "storage_gb") ??
    getNested(specs, "storage");
  if (Array.isArray(raw)) {
    const nums = raw.map((x) => Number(String(x).match(/\d+/)?.[0])).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length) {
      const unique = [...new Set(nums)].sort((a, b) => a - b);
      return {
        display: unique.map((s) => (s >= 1024 ? `${s / 1024} TB` : `${s} GB`)).join(" / "),
        numeric: Math.max(...unique),
      };
    }
  }
  const num = pickNumber(specs, ["performance.storage_gb", "memory.storage_gb", "storage_gb", "storage"]);
  if (num != null) {
    return { display: num >= 1024 ? `${num / 1024} TB` : `${num} GB`, numeric: num };
  }
  return { display: "—", numeric: null };
}

function extractResolution(specs: JsonRecord): string | null {
  const width = pickNumber(specs, ["display.resolution_width", "display_specs.resolution_width"]);
  const height = pickNumber(specs, ["display.resolution_height", "display_specs.resolution_height"]);
  if (width && height) return `${width} × ${height} px`;
  return pickString(specs, ["display.resolution", "display_specs.resolution", "resolution"]);
}

function extractCamera(specs: JsonRecord, side: "rear" | "front"): string | null {
  const arr = getNested(specs, "cameras");
  if (Array.isArray(arr) && arr.length > 0) {
    const matched = arr
      .filter((c): c is JsonRecord => Boolean(c && typeof c === "object"))
      .filter((c) => {
        const t = String(c.type ?? "").toLowerCase();
        return side === "rear" ? t !== "selfie" && t !== "front" : t === "selfie" || t === "front";
      })
      .map((c) => (c.mp ? `${c.mp} MP` : null))
      .filter(Boolean);
    if (matched.length > 0) return matched.join(" + ");
  }
  const paths =
    side === "rear"
      ? ["camera.rear", "cameras.rear", "main_camera", "rear_camera", "camera.main"]
      : ["camera.front", "cameras.front", "selfie_camera", "front_camera", "camera.selfie"];
  return pickString(specs, paths);
}

function extractTopBenchmark(phone: ComparisonPhone): { display: string; numeric: number | null; unit?: string | null } {
  if (phone.benchmarks.length > 0) {
    const top = [...phone.benchmarks].sort((a, b) => b.score - a.score)[0];
    const suite = top.benchmark_name.trim();
    const version = top.suite_version?.trim() ?? "";
    const label = version ? `${suite} ${version}` : suite;
    return {
      display: `${top.score.toLocaleString()} (${label})`,
      numeric: top.score,
      unit: `${suite.toLowerCase()}::${version.toLowerCase()}`,
    };
  }
  const specs = asRecord(phone.specifications);
  const antutu = pickNumber(specs, ["benchmarks.antutu", "performance.antutu", "antutu"]);
  if (antutu != null) return { display: `${antutu.toLocaleString()} (AnTuTu)`, numeric: antutu, unit: "antutu::" };
  return { display: "—", numeric: null, unit: null };
}

type FieldDefinition = {
  key: string;
  label: string;
  category: string;
  rule: WinnerRule;
  extract: (phone: ComparisonPhone) => { display: string; numeric?: number | null; unit?: string | null };
};

const FIELD_DEFINITIONS: FieldDefinition[] = [
  // Overview
  {
    key: "brand",
    label: "Brand",
    category: "Overview",
    rule: "none",
    extract: (p) => ({ display: p.brand || "—" }),
  },
  {
    key: "starting_price",
    label: "Starting price",
    category: "Overview",
    rule: "lower",
    extract: (p) => ({
      display: p.starting_price != null ? formatPrice(p.starting_price, p.price_currency) : "—",
      numeric: p.starting_price,
    }),
  },
  {
    key: "launch_date",
    label: "Launch date",
    category: "Overview",
    rule: "none",
    extract: (p) => ({
      display: formatIsoDate(p.launch_date),
    }),
  },
  {
    key: "model_number",
    label: "Model number",
    category: "Overview",
    rule: "none",
    extract: (p) => ({ display: p.model_number || "—" }),
  },
  {
    key: "operating_system",
    label: "Operating system",
    category: "Overview",
    rule: "none",
    extract: (p) => {
      const specs = asRecord(p.specifications);
      const os =
        p.operating_system ||
        pickString(specs, ["software.operating_system", "os", "platform.os", "operating_system"]);
      const version = pickString(specs, ["software.version_at_launch", "software.version"]);
      if (os && version && !os.includes(version)) return { display: `${os} ${version}` };
      return { display: os || "—" };
    },
  },
  {
    key: "verification_status",
    label: "Data verification",
    category: "Overview",
    rule: "none",
    extract: (p) => ({
      display: p.verification_status
        ? p.verification_status[0].toUpperCase() + p.verification_status.slice(1)
        : "Unverified",
    }),
  },

  // Display
  {
    key: "display_size",
    label: "Screen size",
    category: "Display",
    rule: "none",
    extract: (p) => ({
      display: p.display_size_inches != null ? `${p.display_size_inches}"` : "—",
      numeric: p.display_size_inches,
    }),
  },
  {
    key: "display_type",
    label: "Panel type",
    category: "Display",
    rule: "none",
    extract: (p) => {
      const val = pickString(asRecord(p.specifications), [
        "display.type",
        "display_specs.type",
        "display_type",
        "screen_type",
      ]);
      return { display: val || "—" };
    },
  },
  {
    key: "display_resolution",
    label: "Resolution",
    category: "Display",
    rule: "none",
    extract: (p) => ({ display: extractResolution(asRecord(p.specifications)) || "—" }),
  },
  {
    key: "refresh_rate",
    label: "Refresh rate",
    category: "Display",
    rule: "higher",
    extract: (p) => {
      const hz = pickNumber(
        asRecord(p.specifications),
        [
          "display.refresh_rate_hz",
          "display.refresh_rate",
          "display_specs.refresh_rate",
          "refresh_rate_hz",
          "refresh_rate",
        ],
        true
      );
      return { display: hz != null ? `${hz} Hz` : "—", numeric: hz };
    },
  },
  {
    key: "peak_brightness",
    label: "Peak brightness",
    category: "Display",
    rule: "higher",
    extract: (p) => {
      const nits = pickNumber(
        asRecord(p.specifications),
        [
          "display.peak_brightness_nits",
          "display.brightness",
          "peak_brightness_nits",
        ],
        true
      );
      return { display: nits != null ? `${nits.toLocaleString()} nits` : "—", numeric: nits };
    },
  },

  // Performance & Memory
  {
    key: "chipset",
    label: "Chipset / SoC",
    category: "Performance & Memory",
    rule: "none",
    extract: (p) => {
      const fallback = pickString(asRecord(p.specifications), [
        "performance.chipset",
        "platform.chipset",
        "processor.name",
        "soc",
      ]);
      return { display: p.chipset || fallback || "—" };
    },
  },
  {
    key: "ram",
    label: "RAM",
    category: "Performance & Memory",
    rule: "higher",
    extract: (p) => extractRamGb(p),
  },
  {
    key: "storage",
    label: "Storage",
    category: "Performance & Memory",
    rule: "higher",
    extract: (p) => extractStorageGb(p),
  },
  {
    key: "benchmark",
    label: "Top benchmark",
    category: "Performance & Memory",
    rule: "higher",
    extract: (p) => extractTopBenchmark(p),
  },

  // Camera
  {
    key: "rear_camera",
    label: "Rear camera",
    category: "Camera",
    rule: "none",
    extract: (p) => ({ display: extractCamera(asRecord(p.specifications), "rear") || "—" }),
  },
  {
    key: "front_camera",
    label: "Front camera",
    category: "Camera",
    rule: "none",
    extract: (p) => ({ display: extractCamera(asRecord(p.specifications), "front") || "—" }),
  },

  // Battery & Charging
  {
    key: "battery_capacity",
    label: "Battery capacity",
    category: "Battery & Charging",
    rule: "higher",
    extract: (p) => ({
      display: p.battery_capacity_mah != null ? `${p.battery_capacity_mah.toLocaleString()} mAh` : "—",
      numeric: p.battery_capacity_mah,
    }),
  },
  {
    key: "wired_charging",
    label: "Wired charging",
    category: "Battery & Charging",
    rule: "higher",
    extract: (p) => {
      const watts = pickNumber(asRecord(p.specifications), [
        "battery.wired_charging_w",
        "battery.charging_w",
        "battery_specs.charging",
        "charging_w",
      ]);
      return { display: watts != null ? `${watts} W` : "—", numeric: watts };
    },
  },
  {
    key: "wireless_charging",
    label: "Wireless charging",
    category: "Battery & Charging",
    rule: "none",
    extract: (p) => {
      const val = pickBoolean(asRecord(p.specifications), [
        "battery.wireless_charging",
        "wireless_charging",
      ]);
      return { display: val === null ? "—" : val ? "Yes" : "No" };
    },
  },

  // Connectivity & Build
  {
    key: "network",
    label: "Network / 5G",
    category: "Connectivity & Build",
    rule: "none",
    extract: (p) => {
      const val = pickString(asRecord(p.specifications), [
        "connectivity.network",
        "network.technology",
        "network",
      ]);
      return { display: val || "—" };
    },
  },
  {
    key: "nfc",
    label: "NFC",
    category: "Connectivity & Build",
    rule: "none",
    extract: (p) => {
      const val = pickBoolean(asRecord(p.specifications), ["connectivity.nfc", "nfc"]);
      return { display: val === null ? "—" : val ? "Yes" : "No" };
    },
  },
  {
    key: "ip_rating",
    label: "Water / dust rating",
    category: "Connectivity & Build",
    rule: "none",
    extract: (p) => {
      const val = pickString(asRecord(p.specifications), [
        "build.ip_rating",
        "body.ip_rating",
        "ip_rating",
      ]);
      return { display: val || "—" };
    },
  },
  {
    key: "weight",
    label: "Weight",
    category: "Connectivity & Build",
    rule: "none",
    extract: (p) => {
      const grams = pickNumber(asRecord(p.specifications), [
        "build.weight_g",
        "body.weight",
        "weight_g",
        "weight",
      ]);
      return { display: grams != null ? `${grams} g` : "—", numeric: grams };
    },
  },
];

function computeWinners(values: (number | null)[], rule: WinnerRule, units?: (string | null)[]): Set<number> {
  const winners = new Set<number>();
  if (rule === "none") return winners;

  const valid = values
    .map((val, idx) => ({ val, idx }))
    .filter((entry): entry is { val: number; idx: number } => entry.val !== null && Number.isFinite(entry.val));

  if (valid.length < 2) return winners;

  // Don't compare across mixed or unknown currencies / benchmark suites
  if (units) {
    const unitSet = new Set<string>();
    for (const entry of valid) {
      const u = units[entry.idx]?.trim().toUpperCase();
      if (!u) return winners; // Unknown unit on a participating device -> cannot safely rank
      unitSet.add(u);
    }
    if (unitSet.size !== 1) return winners;
  }

  const target =
    rule === "higher"
      ? Math.max(...valid.map((v) => v.val))
      : Math.min(...valid.map((v) => v.val));

  const allEqual = valid.every((v) => v.val === target);
  if (allEqual) return winners;

  for (const entry of valid) {
    if (entry.val === target) winners.add(entry.idx);
  }
  return winners;
}

export function buildComparisonMatrix(phones: ComparisonPhone[]): {
  sections: ComparisonSection[];
  winCounts: number[];
} {
  const sectionMap = new Map<string, ComparisonRow[]>();
  const winCounts = phones.map(() => 0);

  for (const def of FIELD_DEFINITIONS) {
    const extracted = phones.map((phone) => def.extract(phone));
    const numerics = extracted.map((e) => (e.numeric !== undefined ? e.numeric : null));
    const units =
      def.key === "starting_price"
        ? phones.map((p) => p.price_currency)
        : def.key === "benchmark"
          ? extracted.map((e) => e.unit ?? null)
          : undefined;
    const winners = computeWinners(numerics, def.rule, units);

    const cells: ComparisonCell[] = extracted.map((item, idx) => {
      const isEmpty = !item.display || item.display === "—";
      const isWinner = winners.has(idx);
      if (isWinner) winCounts[idx] += 1;
      return {
        display: item.display || "—",
        numeric: numerics[idx],
        isWinner,
        isEmpty,
      };
    });

    const allEmpty = cells.every((c) => c.isEmpty);
    const normalizedDisplayValues = new Set(cells.map((c) => c.display.trim().toLowerCase()));
    const hasDifference = phones.length >= 2 && normalizedDisplayValues.size > 1;

    const row: ComparisonRow = {
      key: def.key,
      label: def.label,
      category: def.category,
      rule: def.rule,
      cells,
      hasDifference,
      allEmpty,
    };

    const existing = sectionMap.get(def.category) ?? [];
    existing.push(row);
    sectionMap.set(def.category, existing);
  }

  const sections: ComparisonSection[] = Array.from(sectionMap.entries()).map(([title, rows]) => ({
    title,
    rows,
  }));

  return { sections, winCounts };
}

/**
 * Smartprix-style 0-100 Spec Score computed from available hardware specs.
 * Weights: Processor/Chipset (25), Display (20), Camera (20), Battery (20), Memory/RAM (15).
 */
export function computeSpecScore(phone: {
  chipset?: string | null;
  display_size_inches?: number | null;
  battery_capacity_mah?: number | null;
  ram_gb?: number | null;
  refresh_rate?: number | null;
  camera_main_mp?: number | null;
  specifications?: Record<string, unknown> | null;
  variants?: { ram_gb: number | null; storage_gb: number | null }[];
}): number {
  const specs = asRecord(phone.specifications);

  // 1. Processor (0-25)
  let cpuScore = 10;
  const chip = (phone.chipset ?? pickString(specs, ["chipset", "processor", "soc", "hardware.chipset"]) ?? "").toLowerCase();
  if (/snapdragon 8|apple a1[789]|dimensity 9[234]|exynos 24|tensor g[34]/.test(chip)) cpuScore = 24;
  else if (/snapdragon 7|dimensity 8|apple a1[456]|exynos 1[34]|tensor g2/.test(chip)) cpuScore = 19;
  else if (/snapdragon 6|dimensity 7|helio g9/.test(chip)) cpuScore = 15;
  else if (chip) cpuScore = 13;

  // 2. Display (0-20)
  const dispSize = phone.display_size_inches ?? pickNumber(specs, ["display_size", "display.size"]) ?? 0;
  const hz = phone.refresh_rate ?? pickNumber(specs, ["refresh_rate", "display.refresh_rate"], true) ?? 60;
  let dispScore = 8;
  if (dispSize >= 6.4) dispScore += 5;
  else if (dispSize >= 6.0) dispScore += 3;
  if (hz >= 120) dispScore += 7;
  else if (hz >= 90) dispScore += 4;
  else dispScore += 1;

  // 3. Camera (0-20)
  const mp = phone.camera_main_mp ?? pickNumber(specs, ["camera_main_mp", "camera.main_mp", "camera.rear"], true) ?? 0;
  let camScore = 8;
  if (mp >= 108) camScore = 19;
  else if (mp >= 50) camScore = 17;
  else if (mp >= 48) camScore = 15;
  else if (mp >= 12) camScore = 12;

  // 4. Battery (0-20)
  const bat = phone.battery_capacity_mah ?? pickNumber(specs, ["battery_mah", "battery.capacity_mah"]) ?? 0;
  let batScore = 8;
  if (bat >= 6000) batScore = 20;
  else if (bat >= 5000) batScore = 18;
  else if (bat >= 4500) batScore = 15;
  else if (bat >= 3500) batScore = 12;

  // 5. Memory (0-15)
  const variantRam = phone.variants?.reduce((m, v) => Math.max(m, v.ram_gb ?? 0), 0) ?? 0;
  const ram = Math.max(phone.ram_gb ?? 0, variantRam, pickNumber(specs, ["ram_gb", "memory.ram_gb"], true) ?? 0);
  let memScore = 6;
  if (ram >= 16) memScore = 15;
  else if (ram >= 12) memScore = 14;
  else if (ram >= 8) memScore = 12;
  else if (ram >= 6) memScore = 9;

  return Math.min(99, Math.max(35, cpuScore + dispScore + camScore + batScore + memScore));
}
