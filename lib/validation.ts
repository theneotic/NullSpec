import { z } from "zod";

export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,119}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const slugSchema = z.string().regex(SLUG_REGEX, "Invalid phone slug.");

export function parseLimit(raw: string | null, defaultVal = 24, max = 100): number {
  if (!raw) return defaultVal;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || String(parsed) !== raw.trim()) return defaultVal;
  return Math.min(Math.max(parsed, 1), max);
}

export function parseSearchQuery(raw: string | null): { ok: true; value: string } | { ok: false; error: string } {
  if (!raw) return { ok: true, value: "" };
  const trimmed = raw.trim();
  if (trimmed.length > 80) {
    return { ok: false, error: "Search query must be 80 characters or fewer." };
  }
  // Allow Unicode letters, numbers, spaces, hyphens, plus signs, and dots
  const sanitized = trimmed.replace(/[^\p{L}\p{N}\s\-+.]/gu, "").trim();
  return { ok: true, value: sanitized };
}

export function quotePostgrestLike(term: string): string {
  const escaped = term.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"%${escaped}%"`;
}

export function parseSlugList(
  raw: string | null,
  maxItems: number
): { ok: true; value: string[] } | { ok: false; error: string } {
  if (!raw || !raw.trim()) return { ok: true, value: [] };
  const parts = Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
  if (parts.length > maxItems) {
    return { ok: false, error: `At most ${maxItems} slugs may be provided.` };
  }
  for (const slug of parts) {
    if (!slugSchema.safeParse(slug).success) {
      return { ok: false, error: `Invalid slug format: ${slug.slice(0, 40)}` };
    }
  }
  return { ok: true, value: parts };
}

export function parseBrandParam(
  raw: string | null
): { ok: true; kind: "none" } | { ok: true; kind: "uuid" | "slug"; value: string } | { ok: false; error: string } {
  if (!raw || !raw.trim()) return { ok: true, kind: "none" };
  const trimmed = raw.trim();
  if (UUID_REGEX.test(trimmed)) return { ok: true, kind: "uuid", value: trimmed };
  if (SLUG_REGEX.test(trimmed)) return { ok: true, kind: "slug", value: trimmed };
  return { ok: false, error: "Invalid brand filter." };
}
