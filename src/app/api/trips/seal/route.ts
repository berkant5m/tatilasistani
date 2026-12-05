import { NextResponse } from "next/server";
import { z } from "zod";
import { serverConfig } from "@/lib/config/server";
import { clientKey, rateLimit } from "@/lib/http/rate-limit";
import { jsonError, noStore, readJson } from "@/lib/http/json";
import { sealTrip } from "@/lib/monad/trip-proof";
import { liveAccess } from "@/lib/payments/access";
import { readSession } from "@/lib/session";

export const maxDuration = 90;

const bodySchema = z.object({
  tripId: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/),
  markdown: z.string().min(1).max(24_000),
  ratings: z
    .array(z.object({ agentId: z.string().regex(/^\d{1,20}$/), stars: z.number().int().min(1).max(5) }))
    .min(1)
    .max(8),
  payments: z.array(z.string().regex(/^0x[0-9a-fA-F]{64}$/)).max(8),
});

/**
 * Seals a trip on Monad: stores the trip.md hash and rates the agents that
 * served it in the ERC-8004 Reputation Registry. Only agents this app has
 * registered can be rated, and only sessions with live access can seal.
 */
export async function POST(req: Request) {
  if (!rateLimit(`seal:${clientKey(req)}`, 3, 60_000)) return jsonError(429, "rate_limited", "Too many seal requests.");
  const session = await readSession();
  const access = liveAccess(session);
  if (!access.allowed) return jsonError(403, "live_locked", "Unlock live mode in Settings to seal this trip.");
  if (access.mode === "demo" && !rateLimit(`demo-seal:${clientKey(req)}`, 6, 3_600_000)) return jsonError(429, "demo_limit", "Demo limit reached for now. Please try again later.");

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await readJson(req, 32 * 1024));
  } catch {
    return jsonError(400, "invalid_request", "Invalid seal request.");
  }

  const known = new Set(Object.values(serverConfig().agentIds).map(String));
  const ids = body.ratings.map((r) => r.agentId);
  if (ids.some((id) => !known.has(id)) || new Set(ids).size !== ids.length) {
    return jsonError(400, "unknown_agent", "Only registered agents from this trip can be rated, once each.");
  }

  const outcome = await sealTrip({
    tripId: body.tripId,
    markdown: body.markdown,
    ratings: body.ratings.map((r) => ({ agentId: BigInt(r.agentId), stars: r.stars })),
    payments: body.payments as `0x${string}`[],
  });
  if (!outcome.ok) return jsonError(outcome.status, outcome.code, outcome.message);
  const { txHash, blockNumber, tripHash, contract, sealedAt } = outcome;
  return NextResponse.json({ txHash, blockNumber, tripHash, contract, sealedAt }, { headers: noStore });
}
