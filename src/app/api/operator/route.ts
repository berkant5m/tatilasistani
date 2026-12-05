import { NextResponse } from "next/server";
import { z } from "zod";
import { clientKey, rateLimit } from "@/lib/http/rate-limit";
import { jsonError, noStore, readJson } from "@/lib/http/json";
import { lockOperator, unlockOperator } from "@/lib/session";

/** Operator unlock for live payments. The secret travels in the body, never in a URL. */
export async function POST(req: Request) {
  if (!rateLimit(`op:${clientKey(req)}`, 5, 5 * 60_000)) return jsonError(429, "rate_limited", "Too many attempts.");
  const parsed = z.object({ secret: z.string().min(6).max(128) }).safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid_request", "Secret required.");
  const ok = await unlockOperator(parsed.data.secret);
  if (!ok) return jsonError(401, "invalid_secret", "Operator secret is incorrect.");
  return NextResponse.json({ operator: true }, { headers: noStore });
}

export async function DELETE() {
  await lockOperator();
  return NextResponse.json({ operator: false }, { headers: noStore });
}
