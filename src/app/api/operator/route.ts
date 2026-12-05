import { NextResponse } from "next/server";
import { z } from "zod";
import { clientKey, rateLimit } from "@/lib/http/rate-limit";
import { jsonError, noStore, readJson } from "@/lib/http/json";
import { lockOperator, unlockAccess } from "@/lib/session";

/** Unlocks live mode with the operator secret or the public demo code. The code travels in the body, never in a URL. */
export async function POST(req: Request) {
  if (!rateLimit(`op:${clientKey(req)}`, 8, 5 * 60_000)) return jsonError(429, "rate_limited", "Too many attempts.");
  const parsed = z.object({ secret: z.string().min(6).max(128) }).safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid_request", "Access code required.");
  const mode = await unlockAccess(parsed.data.secret.trim());
  if (!mode) return jsonError(401, "invalid_secret", "That access code is not valid.");
  return NextResponse.json({ mode }, { headers: noStore });
}

export async function DELETE() {
  await lockOperator();
  return NextResponse.json({ operator: false }, { headers: noStore });
}
