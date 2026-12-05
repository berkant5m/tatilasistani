import { describe, expect, it } from "vitest";
import type { PaymentRequired } from "@x402/core/types";
import { evaluatePayment } from "@/lib/payments/policy";
import type { SpendPermission } from "@/lib/payments/types";
import { TEST_USDC } from "@/lib/monad/constants";

const PAY_TO = "0x79795740e143EeCFeD3Cda71eeBba8D34c606876";
const URL_ = "https://tatilasistani.com/api/providers/azure-bay-hotels/quote?offer=sea-view-deluxe&nights=5&guests=2";
const NOW = 1_800_000_000_000;

const permission = (over: Partial<SpendPermission> = {}): SpendPermission => ({
  id: "p1",
  sessionId: "s1",
  network: "eip155:10143",
  asset: TEST_USDC,
  payTo: PAY_TO,
  endpoints: ["https://tatilasistani.com/api/providers/azure-bay-hotels/quote"],
  maxPerCallAtomic: "10000",
  capAtomic: "30000",
  spentAtomic: "0",
  reservedAtomic: "0",
  createdAt: NOW - 1000,
  expiresAt: NOW + 60_000,
  revokedAt: null,
  ...over,
});

const challenge = (over: Partial<PaymentRequired["accepts"][number]> = {}, resourceUrl = URL_): PaymentRequired => ({
  x402Version: 2,
  resource: { url: resourceUrl, description: "", mimeType: "application/json" },
  accepts: [
    {
      scheme: "exact",
      network: "eip155:10143",
      asset: TEST_USDC,
      amount: "10000",
      payTo: PAY_TO,
      maxTimeoutSeconds: 120,
      extra: { name: "USDC", version: "2" },
      ...over,
    },
  ],
});

const code = (r: ReturnType<typeof evaluatePayment>) => (r.ok ? "ok" : r.code);

describe("evaluatePayment", () => {
  it("accepts an exactly matching challenge", () => {
    const r = evaluatePayment(permission(), challenge(), URL_, NOW);
    expect(r.ok && r.amount).toBe(10000n);
  });
  it("rejects unapproved endpoints", () => {
    expect(code(evaluatePayment(permission({ endpoints: [] }), challenge(), URL_, NOW))).toBe("endpoint_not_allowed");
  });
  it("rejects expired and revoked permissions", () => {
    expect(code(evaluatePayment(permission({ expiresAt: NOW }), challenge(), URL_, NOW))).toBe("permission_expired");
    expect(code(evaluatePayment(permission({ revokedAt: NOW - 1 }), challenge(), URL_, NOW))).toBe("permission_revoked");
  });
  it("rejects wrong chain, asset and recipient", () => {
    expect(code(evaluatePayment(permission(), challenge({ network: "eip155:143" }), URL_, NOW))).toBe("wrong_network");
    expect(code(evaluatePayment(permission(), challenge({ asset: "0x754704Bc059F8C67012fEd69BC8A327a5aafb603" }), URL_, NOW))).toBe("wrong_asset");
    expect(code(evaluatePayment(permission(), challenge({ payTo: "0x000000000000000000000000000000000000dEaD" }), URL_, NOW))).toBe("wrong_recipient");
  });
  it("rejects amounts over the per-call limit and remaining budget", () => {
    expect(code(evaluatePayment(permission(), challenge({ amount: "10001" }), URL_, NOW))).toBe("amount_over_call_limit");
    expect(code(evaluatePayment(permission({ spentAtomic: "20000", reservedAtomic: "5000" }), challenge(), URL_, NOW))).toBe("amount_over_budget");
  });
  it("rejects malformed amounts and non-exact schemes", () => {
    expect(code(evaluatePayment(permission(), challenge({ amount: "0.01" }), URL_, NOW))).toBe("invalid_amount");
    expect(code(evaluatePayment(permission(), challenge({ scheme: "upto" }), URL_, NOW))).toBe("no_matching_requirement");
  });
  it("rejects challenges for a different resource", () => {
    expect(code(evaluatePayment(permission(), challenge({}, "https://evil.example/api/x"), URL_, NOW))).toBe("resource_mismatch");
  });
  it("rejects overly long authorization windows", () => {
    expect(code(evaluatePayment(permission(), challenge({ maxTimeoutSeconds: 3600 }), URL_, NOW))).toBe("timeout_too_long");
  });
});
