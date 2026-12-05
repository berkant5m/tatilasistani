import "server-only";

/**
 * Best-effort fixed-window limiter per key (in-process). Complements, but never
 * replaces, the authoritative spend checks in the payment store.
 */
const windows = new Map<string, { start: number; count: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    if (windows.size > 5_000) windows.clear();
    return true;
  }
  w.count += 1;
  return w.count <= limit;
}

export const clientKey = (req: Request) =>
  req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
