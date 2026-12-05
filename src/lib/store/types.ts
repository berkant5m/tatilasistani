import type { AttemptState, PaymentAttempt, SpendPermission } from "@/lib/payments/types";

export type ReserveResult =
  | { ok: true; attempt: PaymentAttempt }
  | { ok: false; reason: "not_found" | "revoked" | "expired" | "over_budget" | "global_cap" | "duplicate"; existing?: PaymentAttempt };

export interface ReserveInput {
  permissionId: string;
  sessionId: string;
  idempotencyKey: string;
  provider: string;
  endpoint: string;
  amountAtomic: bigint;
  now: number;
}

/**
 * Authoritative spend state. `reserve` must be atomic: it checks expiry,
 * revocation, the permission cap, the global daily cap and idempotency, then
 * reserves the amount — all in one step.
 */
export interface PaymentStore {
  readonly durable: boolean;
  createPermission(permission: SpendPermission): Promise<void>;
  getPermission(id: string): Promise<SpendPermission | null>;
  revokePermission(id: string, sessionId: string, now: number): Promise<SpendPermission | null>;
  reserve(input: ReserveInput): Promise<ReserveResult>;
  /** Moves the attempt to a new state; settled moves reserved→spent, failed releases the reservation. */
  transition(attemptId: string, state: Exclude<AttemptState, "reserved">, patch?: { txHash?: string; errorCode?: string }): Promise<PaymentAttempt | null>;
  getAttempt(id: string): Promise<PaymentAttempt | null>;
  listAttempts(sessionId: string): Promise<PaymentAttempt[]>;
}

/** Daily ceiling across all sessions — protects the shared test wallet. */
export const GLOBAL_DAILY_CAP_ATOMIC = 500_000n; // 0.5 test USDC
