export function safeHttpUrl(
  raw: string | null | undefined,
  options: { httpsOnly?: boolean } = {}
): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (options.httpsOnly) {
      return parsed.protocol === "https:" ? parsed.toString() : null;
    }
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
