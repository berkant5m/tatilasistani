/**
 * Deterministic spend policy. Runs before anything is signed and fails closed:
 * an x402 challenge is payable only if every field matches the user's approved
 * permission exactly. Pure — no I/O — so every rule is unit tested.
 */
import type { PaymentRequired, PaymentRequirements } from "@x402/core/types";
import { MONAD_TESTNET_CAIP2, TEST_USDC } from "@/lib/monad/constants";
import { parseAtomic } from "@/lib/money";
import type { SpendPermission } from "./types";

export const POLICY = {
  maxPerCallAtomic: 10_000n, // 0.01 test USDC
  sessionCapAtomic: 30_000n, // 0.03 test USDC
  permissionTtlMs: 10 * 60 * 1000,
  maxTimeoutSeconds: 300,
} as const;

export type PolicyErrorCode =
  | "permission_revoked"
  | "permission_expired"
  | "unsupported_version"
  | "no_matching_requirement"
  | "wrong_network"
  | "wrong_asset"
  | "wrong_recipient"
  | "endpoint_not_allowed"
  | "resource_mismatch"
  | "amount_over_call_limit"
  | "amount_over_budget"
  | "invalid_amount"
  | "timeout_too_long";

export type PolicyResult =
  | { ok: true; requirement: PaymentRequirements; amount: bigint }
  | { ok: false; code: PolicyErrorCode; message: string };

const sameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** `origin + pathname`, so query strings (quote params) never widen the allowlist. */
export function endpointKey(url: string): string {
  const u = new URL(url);
  return `${u.origin}${u.pathname}`;
}

export function remainingAtomic(p: SpendPermission): bigint {
  return parseAtomic(p.capAtomic) - parseAtomic(p.spentAtomic) - parseAtomic(p.reservedAtomic);
}

export function evaluatePayment(
  permission: SpendPermission,
  challenge: PaymentRequired,
  requestUrl: string,
  now: number,
): PolicyResult {
  const fail = (code: PolicyErrorCode, message: string): PolicyResult => ({ ok: false, code, message });

  if (permission.revokedAt !== null) return fail("permission_revoked", "The spending permission was revoked.");
  if (now >= permission.expiresAt) return fail("permission_expired", "The spending permission has expired.");
  if (challenge.x402Version !== 2) return fail("unsupported_version", "Only x402 v2 challenges are accepted.");

  const endpoint = endpointKey(requestUrl);
  if (!permission.endpoints.includes(endpoint)) return fail("endpoint_not_allowed", "Endpoint is not in the approved list.");
  if (!challenge.resource?.url || endpointKey(challenge.resource.url) !== endpoint) {
    return fail("resource_mismatch", "The challenge does not refer to the requested resource.");
  }

  const exact = challenge.accepts.filter((r) => r.scheme === "exact");
  if (exact.length === 0) return fail("no_matching_requirement", "No 'exact' payment option offered.");

  const onNetwork = exact.filter((r) => r.network === MONAD_TESTNET_CAIP2 && r.network === permission.network);
  if (onNetwork.length === 0) return fail("wrong_network", "Payment is not requested on Monad Testnet.");

  const inAsset = onNetwork.filter((r) => sameAddress(r.asset, TEST_USDC) && sameAddress(r.asset, permission.asset));
  if (inAsset.length === 0) return fail("wrong_asset", "Payment is not requested in approved test USDC.");

  const toRecipient = inAsset.filter((r) => sameAddress(r.payTo, permission.payTo));
  if (toRecipient.length === 0) return fail("wrong_recipient", "Payment recipient does not match the approved provider.");

  const requirement = toRecipient[0];
  let amount: bigint;
  try {
    amount = parseAtomic(requirement.amount);
  } catch {
    return fail("invalid_amount", "Requested amount is not a valid integer.");
  }
  if (amount <= 0n) return fail("invalid_amount", "Requested amount must be positive.");
  if (amount > parseAtomic(permission.maxPerCallAtomic)) return fail("amount_over_call_limit", "Amount exceeds the per-call limit.");
  if (amount > remainingAtomic(permission)) return fail("amount_over_budget", "Amount exceeds the remaining approved budget.");
  if (requirement.maxTimeoutSeconds > POLICY.maxTimeoutSeconds) return fail("timeout_too_long", "Authorization window is too long.");

  return { ok: true, requirement, amount };
}
