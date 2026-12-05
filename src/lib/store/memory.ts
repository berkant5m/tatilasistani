import { randomUUID } from "node:crypto";
import type { PaymentAttempt, SpendPermission } from "@/lib/payments/types";
import { GLOBAL_DAILY_CAP_ATOMIC, type PaymentStore, type ReserveInput, type ReserveResult } from "./types";

const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);

/**
 * In-process store. Every method runs synchronously between awaits, so
 * reservations are atomic within one Node.js process. Not durable.
 */
export class MemoryStore implements PaymentStore {
  readonly durable = false;
  private permissions = new Map<string, SpendPermission>();
  private attempts = new Map<string, PaymentAttempt>();
  private idempotency = new Map<string, string>();
  private daily = new Map<string, bigint>();

  async createPermission(permission: SpendPermission) {
    this.permissions.set(permission.id, structuredClone(permission));
  }

  async getPermission(id: string) {
    const p = this.permissions.get(id);
    return p ? structuredClone(p) : null;
  }

  async revokePermission(id: string, sessionId: string, now: number) {
    const p = this.permissions.get(id);
    if (!p || p.sessionId !== sessionId) return null;
    p.revokedAt ??= now;
    return structuredClone(p);
  }

  async reserve(input: ReserveInput): Promise<ReserveResult> {
    const existingId = this.idempotency.get(input.idempotencyKey);
    if (existingId) return { ok: false, reason: "duplicate", existing: structuredClone(this.attempts.get(existingId)!) };

    const p = this.permissions.get(input.permissionId);
    if (!p || p.sessionId !== input.sessionId) return { ok: false, reason: "not_found" };
    if (p.revokedAt !== null) return { ok: false, reason: "revoked" };
    if (input.now >= p.expiresAt) return { ok: false, reason: "expired" };

    const remaining = BigInt(p.capAtomic) - BigInt(p.spentAtomic) - BigInt(p.reservedAtomic);
    if (input.amountAtomic > remaining) return { ok: false, reason: "over_budget" };

    const day = dayKey(input.now);
    const usedToday = this.daily.get(day) ?? 0n;
    if (usedToday + input.amountAtomic > GLOBAL_DAILY_CAP_ATOMIC) return { ok: false, reason: "global_cap" };

    p.reservedAtomic = (BigInt(p.reservedAtomic) + input.amountAtomic).toString();
    this.daily.set(day, usedToday + input.amountAtomic);

    const attempt: PaymentAttempt = {
      id: randomUUID(),
      permissionId: p.id,
      sessionId: input.sessionId,
      idempotencyKey: input.idempotencyKey,
      provider: input.provider,
      endpoint: input.endpoint,
      amountAtomic: input.amountAtomic.toString(),
      state: "reserved",
      txHash: null,
      errorCode: null,
      createdAt: input.now,
      updatedAt: input.now,
    };
    this.attempts.set(attempt.id, attempt);
    this.idempotency.set(input.idempotencyKey, attempt.id);
    return { ok: true, attempt: structuredClone(attempt) };
  }

  async transition(attemptId: string, state: PaymentAttempt["state"], patch: { txHash?: string; errorCode?: string } = {}) {
    const a = this.attempts.get(attemptId);
    if (!a) return null;
    const p = this.permissions.get(a.permissionId);
    const holdsReservation = a.state === "reserved" || a.state === "submitted" || a.state === "unknown";
    const amount = BigInt(a.amountAtomic);

    if (p && holdsReservation && (state === "settled" || state === "failed")) {
      p.reservedAtomic = (BigInt(p.reservedAtomic) - amount).toString();
      if (state === "settled") p.spentAtomic = (BigInt(p.spentAtomic) + amount).toString();
      if (state === "failed") {
        const day = dayKey(a.createdAt);
        this.daily.set(day, (this.daily.get(day) ?? amount) - amount);
      }
    }
    a.state = state;
    a.txHash = patch.txHash ?? a.txHash;
    a.errorCode = patch.errorCode ?? a.errorCode;
    a.updatedAt = Date.now();
    return structuredClone(a);
  }

  async getAttempt(id: string) {
    const a = this.attempts.get(id);
    return a ? structuredClone(a) : null;
  }

  async listAttempts(sessionId: string) {
    return [...this.attempts.values()].filter((a) => a.sessionId === sessionId).map((a) => structuredClone(a));
  }
}
