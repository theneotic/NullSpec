import { NextResponse } from "next/server";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 120;

const bucket = new Map<string, { count: number; resetAt: number }>();

export function getRateLimitHeaders(ip: string): {
  limited: boolean;
  headers: Record<string, string>;
} {
  const now = Date.now();
  const entry = bucket.get(ip);

  if (!entry || entry.resetAt <= now) {
    bucket.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return {
      limited: false,
      headers: {
        "X-RateLimit-Limit": String(MAX_REQUESTS_PER_WINDOW),
        "X-RateLimit-Remaining": String(MAX_REQUESTS_PER_WINDOW - 1),
      },
    };
  }

  entry.count += 1;
  const remaining = Math.max(0, MAX_REQUESTS_PER_WINDOW - entry.count);
  return {
    limited: entry.count > MAX_REQUESTS_PER_WINDOW,
    headers: {
      "X-RateLimit-Limit": String(MAX_REQUESTS_PER_WINDOW),
      "X-RateLimit-Remaining": String(remaining),
    },
  };
}

export function jsonError(message: string, status: number, extraHeaders?: Record<string, string>) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(extraHeaders ?? {}),
      },
    }
  );
}
