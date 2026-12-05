import { z } from "zod";
import { clientKey, rateLimit } from "@/lib/http/rate-limit";
import { jsonError, readJson } from "@/lib/http/json";
import { ndjsonResponse } from "@/lib/http/stream";
import { liveAccess } from "@/lib/payments/access";
import { purchaseQuote } from "@/lib/payments/execute";
import { verifyPermission } from "@/lib/payments/permission-token";
import { toPermissionView } from "@/lib/payments/types";
import { paymentStore } from "@/lib/store";
import { readSession } from "@/lib/session";

export const maxDuration = 120;

const bodySchema = z.object({
  permissionId: z.uuid(),
  permissionToken: z.string().max(4096).optional(),
  purchases: z
    .array(
      z.object({
        provider: z.string().regex(/^[a-z0-9-]{3,48}$/),
        agentId: z.string().regex(/^\d+$/),
        url: z.url(),
        idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
      }),
    )
    .min(1)
    .max(3),
});

/**
 * Executes already-approved premium quote purchases, one at a time. Not a
 * general transfer endpoint: every purchase is re-checked against the stored
 * permission and the on-chain registry before anything is signed.
 */
export async function POST(req: Request) {
  if (!rateLimit(`pay:${clientKey(req)}`, 6, 60_000)) return jsonError(429, "rate_limited", "Too many payment requests.");
  const session = await readSession();
  const access = liveAccess(session);
  if (!session || !access.allowed) return jsonError(403, "live_locked", "Live payments are not available for this session.");

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await readJson(req));
  } catch {
    return jsonError(400, "invalid_request", "Invalid payment request.");
  }

  // The approval may have been stored by another serverless instance.
  const store = paymentStore();
  if (body.permissionToken && !(await store.getPermission(body.permissionId))) {
    const permission = verifyPermission(body.permissionToken, session.id, Date.now());
    if (!permission || permission.id !== body.permissionId) return jsonError(403, "permission_invalid", "The spending approval is invalid or expired.");
    await store.createPermission(permission);
  }

  return ndjsonResponse(async (emit) => {
    emit({ type: "step", step: "payment", status: "active" });
    let failures = 0;
    for (const purchase of body.purchases) {
      const outcome = await purchaseQuote({ sessionId: session.id, permissionId: body.permissionId, ...purchase }, emit);
      if (outcome.ok) {
        emit({ type: "quote", provider: purchase.provider, quote: outcome.quote, txHash: outcome.txHash, blockNumber: outcome.blockNumber });
      } else {
        failures += 1;
        emit({ type: "error", code: outcome.code, message: `${purchase.provider}: ${outcome.message}` });
      }
    }
    const permission = await paymentStore().getPermission(body.permissionId);
    if (permission) emit({ type: "permission", permission: toPermissionView(permission) });
    emit({
      type: "step",
      step: "payment",
      status: failures === body.purchases.length ? "error" : "done",
      detail: failures ? `${body.purchases.length - failures} of ${body.purchases.length} settled` : "All payments settled and verified on Monad",
    });
  });
}
