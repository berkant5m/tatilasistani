import "server-only";
import { liveReadiness, serverConfig } from "@/lib/config/server";
import type { Session } from "@/lib/session";
import { storeIsDurable } from "@/lib/store";

export type LiveAccess =
  | { allowed: true; mode: "operator" | "demo" | "public" }
  | { allowed: false; reason: "not_configured" | "locked"; missing?: string[] };

/**
 * Who may spend from the shared test wallet. Public visitors are allowed only
 * when explicitly enabled AND spend state is durable; otherwise live payments
 * require an operator session. UI confirmation alone is never sufficient.
 */
export function liveAccess(session: Session | null): LiveAccess {
  const ready = liveReadiness();
  if (!ready.payments) {
    const missing = Object.entries({
      AGENT_IDS: ready.discovery,
      PROVIDER_PAY_TO_ADDRESS: ready.paidEndpoint,
      BUYER_PRIVATE_KEY: ready.buyer,
      SESSION_SECRET: ready.sessions,
    })
      .filter(([, ok]) => !ok)
      .map(([key]) => key);
    return { allowed: false, reason: "not_configured", missing };
  }
  if (!session) return { allowed: false, reason: "locked" };
  if (session.operator) return { allowed: true, mode: "operator" };
  if (session.demo && serverConfig().demoCode) return { allowed: true, mode: "demo" };
  if (serverConfig().publicLivePayments && storeIsDurable()) return { allowed: true, mode: "public" };
  return { allowed: false, reason: "locked" };
}
