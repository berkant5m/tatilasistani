import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/http/rate-limit";
import { signPermission } from "@/lib/payments/permission-token";
import { z } from "zod";
import { serverConfig } from "@/lib/config/server";
import { discoverAgents } from "@/lib/discovery/discover";
import { jsonError, noStore, readJson } from "@/lib/http/json";
import { TEST_USDC } from "@/lib/monad/constants";
import { liveAccess } from "@/lib/payments/access";
import { POLICY, endpointKey } from "@/lib/payments/policy";
import { toPermissionView, type SpendPermission } from "@/lib/payments/types";
import { paymentStore } from "@/lib/store";
import { readSession } from "@/lib/session";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), endpoints: z.array(z.url()).min(1).max(3) }),
  z.object({ action: z.literal("revoke"), permissionId: z.uuid() }),
]);

/**
 * Explicit approval of a narrowly scoped, time-limited service-access budget,
 * bound to this session, the registered payee, approved endpoints and asset.
 * Revoking stops future signing; it cannot reverse already-settled payments.
 */
export async function POST(req: Request) {
  const session = await readSession();
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await readJson(req));
  } catch {
    return jsonError(400, "invalid_request", "Invalid permission request.");
  }
  if (!session) return jsonError(401, "no_session", "Session required.");
  const store = paymentStore();

  if (body.action === "revoke") {
    const revoked = await store.revokePermission(body.permissionId, session.id, Date.now());
    if (!revoked) return jsonError(404, "not_found", "Permission not found.");
    return NextResponse.json({ permission: toPermissionView(revoked) }, { headers: noStore });
  }

  const access = liveAccess(session);
  if (!access.allowed) return jsonError(403, `live_${access.reason}`, "Live payments are not available for this session.");
  // Demo visitors share the test wallet: a few live runs per browser and per network per hour.
  if (access.mode === "demo" && (!rateLimit(`demo:${clientKey(req)}`, 6, 3_600_000) || !rateLimit(`demo-s:${session.id}`, 4, 3_600_000))) {
    return jsonError(429, "demo_limit", "Demo limit reached for now. Please try again later.");
  }

  // Only quote endpoints of agents currently resolved from the registry may be approved.
  const { agents } = await discoverAgents();
  const allowed = new Set(agents.filter((a) => a.status === "registered" && a.endpoints).map((a) => endpointKey(a.endpoints!.quote)));
  const endpoints = [...new Set(body.endpoints.map(endpointKey))];
  if (endpoints.some((e) => !allowed.has(e))) return jsonError(422, "endpoint_not_registered", "Endpoint is not a registered agent quote endpoint.");

  const cap = BigInt(endpoints.length) * POLICY.maxPerCallAtomic;
  const now = Date.now();
  const permission: SpendPermission = {
    id: randomUUID(),
    sessionId: session.id,
    network: "eip155:10143",
    asset: TEST_USDC,
    payTo: serverConfig().payTo!,
    endpoints,
    maxPerCallAtomic: POLICY.maxPerCallAtomic.toString(),
    capAtomic: (cap < POLICY.sessionCapAtomic ? cap : POLICY.sessionCapAtomic).toString(),
    spentAtomic: "0",
    reservedAtomic: "0",
    createdAt: now,
    expiresAt: now + POLICY.permissionTtlMs,
    revokedAt: null,
  };
  await store.createPermission(permission);
  return NextResponse.json({ permission: toPermissionView(permission), token: signPermission(permission) }, { headers: noStore });
}
