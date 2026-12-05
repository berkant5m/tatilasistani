import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/store/memory";
import type { SpendPermission } from "@/lib/payments/types";

const base: SpendPermission = {
  id: "p1", sessionId: "s1", network: "eip155:10143", asset: "0x534b2f3A21130d7a60830c2Df862319e593943A3",
  payTo: "0x79795740e143EeCFeD3Cda71eeBba8D34c606876", endpoints: ["https://x/api/q"], maxPerCallAtomic: "10000",
  capAtomic: "20000", spentAtomic: "0", reservedAtomic: "0", createdAt: 0, expiresAt: Date.now() + 60_000, revokedAt: null,
};
const input = (key: string) => ({ permissionId: "p1", sessionId: "s1", idempotencyKey: key, provider: "v", endpoint: "https://x/api/q", amountAtomic: 10_000n, now: Date.now() });

describe("MemoryStore", () => {
  it("reserves atomically up to the cap and blocks duplicates", async () => {
    const store = new MemoryStore();
    await store.createPermission(base);
    const [a, b, c] = await Promise.all([store.reserve(input("k1")), store.reserve(input("k2")), store.reserve(input("k3"))]);
    expect([a.ok, b.ok, c.ok]).toEqual([true, true, false]);
    expect(!c.ok && c.reason).toBe("over_budget");
    const dup = await store.reserve(input("k1"));
    expect(!dup.ok && dup.reason).toBe("duplicate");
  });
  it("moves reserved to spent on settlement and releases on failure", async () => {
    const store = new MemoryStore();
    await store.createPermission(base);
    const r1 = await store.reserve(input("a"));
    const r2 = await store.reserve(input("b"));
    if (!r1.ok || !r2.ok) throw new Error("reserve failed");
    await store.transition(r1.attempt.id, "settled", { txHash: "0xabc" });
    await store.transition(r2.attempt.id, "failed", { errorCode: "x" });
    const p = await store.getPermission("p1");
    expect(p?.spentAtomic).toBe("10000");
    expect(p?.reservedAtomic).toBe("0");
  });
  it("keeps unknown settlements reserved", async () => {
    const store = new MemoryStore();
    await store.createPermission(base);
    const r = await store.reserve(input("u"));
    if (!r.ok) throw new Error("reserve failed");
    await store.transition(r.attempt.id, "unknown");
    expect((await store.getPermission("p1"))?.reservedAtomic).toBe("10000");
  });
  it("refuses other sessions and revoked permissions", async () => {
    const store = new MemoryStore();
    await store.createPermission(base);
    expect((await store.reserve({ ...input("z"), sessionId: "other" })).ok).toBe(false);
    await store.revokePermission("p1", "s1", Date.now());
    const r = await store.reserve(input("y"));
    expect(!r.ok && r.reason).toBe("revoked");
  });
});
