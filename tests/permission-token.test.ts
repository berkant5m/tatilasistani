import { beforeAll, describe, expect, it } from "vitest";
import type { SpendPermission } from "@/lib/payments/types";

let mod: typeof import("@/lib/payments/permission-token");
beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret-with-enough-entropy-0123456789";
  mod = await import("@/lib/payments/permission-token");
});

const now = 1_000_000;
const permission: SpendPermission = {
  id: "8f6c1f8e-2f1b-4c1a-9a43-1d1f6a3e9b10",
  sessionId: "session-a",
  network: "eip155:10143",
  asset: "0x534b2f3A21130d7a60830c2Df862319e593943A3",
  payTo: "0x79795740e143EeCFeD3Cda71eeBba8D34c606876",
  endpoints: ["https://www.tatilasistani.com/api/providers/azure-bay-hotels/quote"],
  maxPerCallAtomic: "10000",
  capAtomic: "30000",
  spentAtomic: "10000",
  reservedAtomic: "0",
  createdAt: now,
  expiresAt: now + 600_000,
  revokedAt: null,
};

describe("permission token", () => {
  it("round-trips for the same session before expiry", () => {
    const back = mod.verifyPermission(mod.signPermission(permission), "session-a", now + 1);
    expect(back?.id).toBe(permission.id);
    expect(back?.capAtomic).toBe("30000");
  });

  it("rejects tampering, other sessions and expired approvals", () => {
    const token = mod.signPermission(permission);
    const [payload, mac] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...permission, capAtomic: "500000" })).toString("base64url");
    expect(mod.verifyPermission(`${forged}.${mac}`, "session-a", now)).toBeNull();
    expect(mod.verifyPermission(`${payload}.x${mac.slice(1)}`, "session-a", now)).toBeNull();
    expect(mod.verifyPermission(token, "session-b", now)).toBeNull();
    expect(mod.verifyPermission(token, "session-a", permission.expiresAt)).toBeNull();
  });
});
