/** Authoritative, server-side payment state. Amounts are atomic-unit decimal strings. */

export interface SpendPermission {
  id: string;
  sessionId: string;
  network: "eip155:10143";
  asset: string;
  payTo: string;
  /** Exact `origin + pathname` of each endpoint this permission may pay. */
  endpoints: string[];
  maxPerCallAtomic: string;
  capAtomic: string;
  spentAtomic: string;
  reservedAtomic: string;
  createdAt: number;
  expiresAt: number;
  revokedAt: number | null;
}

export type AttemptState = "reserved" | "submitted" | "settled" | "failed" | "unknown";

export interface PaymentAttempt {
  id: string;
  permissionId: string;
  sessionId: string;
  idempotencyKey: string;
  provider: string;
  endpoint: string;
  amountAtomic: string;
  state: AttemptState;
  txHash: string | null;
  errorCode: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Public view of a permission (safe to send to the browser). */
export type PermissionView = Omit<SpendPermission, "sessionId">;
export function toPermissionView(permission: SpendPermission): PermissionView {
  const view: Partial<SpendPermission> = { ...permission };
  delete view.sessionId;
  return view as PermissionView;
}
