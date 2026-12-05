import "server-only";
import { x402Client, x402HTTPClient } from "@x402/core/client";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import { serverConfig } from "@/lib/config/server";
import { identityRegistryAbi } from "@/lib/monad/abi";
import { publicClient } from "@/lib/monad/client";
import { IDENTITY_REGISTRY, MONAD_TESTNET_CAIP2 } from "@/lib/monad/constants";
import { safeFetch } from "@/lib/discovery/safe-fetch";
import { quoteSchema, type Quote } from "@/lib/providers/schemas";
import { paymentStore } from "@/lib/store";
import { endpointKey, evaluatePayment } from "./policy";
import { verifySettlement } from "./verify";
import type { PaymentEvent } from "@/lib/agent/events";

export interface PaidQuoteRequest {
  sessionId: string;
  permissionId: string;
  idempotencyKey: string;
  provider: string;
  agentId: string;
  url: string;
}

export type PaidQuoteOutcome =
  | { ok: true; quote: Quote; txHash: string; blockNumber: string }
  | { ok: false; code: string; message: string; txHash?: string };

type Emit = (event: PaymentEvent) => void;

/**
 * Buys one premium quote over x402. Order of operations matters:
 *   1. unpaid request → 402 challenge
 *   2. deterministic policy check + on-chain payee check (fail closed)
 *   3. atomic reservation (idempotent)
 *   4. sign a narrowly scoped EIP-3009 authorization via the official SDK
 *   5. paid retry → facilitator settles → PAYMENT-RESPONSE
 *   6. independent receipt verification on Monad
 */
export async function purchaseQuote(req: PaidQuoteRequest, emit: Emit): Promise<PaidQuoteOutcome> {
  const { buyerKey } = serverConfig();
  if (!buyerKey) return { ok: false, code: "buyer_not_configured", message: "Buyer signer is not configured." };

  const store = paymentStore();
  const permission = await store.getPermission(req.permissionId);
  if (!permission || permission.sessionId !== req.sessionId) {
    return { ok: false, code: "permission_not_found", message: "No approved spending permission for this session." };
  }

  const buyer = privateKeyToAccount(buyerKey);
  const client = new x402Client().register(MONAD_TESTNET_CAIP2, new ExactEvmScheme(buyer));
  const http = new x402HTTPClient(client);

  // 1. Unpaid request — must yield a genuine 402.
  let unpaid: Response;
  try {
    unpaid = await safeFetch(req.url, { headers: { Accept: "application/json" }, timeoutMs: 10_000 });
  } catch (e) {
    return { ok: false, code: "provider_unreachable", message: errorMessage(e) };
  }
  if (unpaid.status !== 402) {
    return { ok: false, code: "unexpected_status", message: `Expected HTTP 402, received ${unpaid.status}.` };
  }
  const challenge = http.getPaymentRequiredResponse((h) => unpaid.headers.get(h), await unpaid.json().catch(() => undefined));

  // 2. Policy + payee identity.
  const verdict = evaluatePayment(permission, challenge, req.url, Date.now());
  if (!verdict.ok) {
    emit({ type: "payment.rejected", provider: req.provider, code: verdict.code, message: verdict.message });
    return { ok: false, code: verdict.code, message: verdict.message };
  }
  const { requirement, amount } = verdict;
  emit({
    type: "payment.requested",
    provider: req.provider,
    amountAtomic: amount.toString(),
    payTo: requirement.payTo,
    network: requirement.network,
    asset: requirement.asset,
    resource: endpointKey(req.url),
  });

  try {
    const agentWallet = await publicClient().readContract({
      address: IDENTITY_REGISTRY,
      abi: identityRegistryAbi,
      functionName: "getAgentWallet",
      args: [BigInt(req.agentId)],
    });
    if (agentWallet.toLowerCase() !== requirement.payTo.toLowerCase()) {
      const message = "Recipient is not the agent wallet registered on-chain for this provider.";
      emit({ type: "payment.rejected", provider: req.provider, code: "payee_not_agent_wallet", message });
      return { ok: false, code: "payee_not_agent_wallet", message };
    }
  } catch (e) {
    return { ok: false, code: "rpc_error", message: `Could not verify the agent wallet: ${errorMessage(e)}` };
  }

  // 3. Atomic reservation.
  const reservation = await store.reserve({
    permissionId: permission.id,
    sessionId: req.sessionId,
    idempotencyKey: req.idempotencyKey,
    provider: req.provider,
    endpoint: endpointKey(req.url),
    amountAtomic: amount,
    now: Date.now(),
  });
  if (!reservation.ok) {
    const message =
      reservation.reason === "duplicate"
        ? "This purchase was already attempted; it will not be signed again."
        : `Reservation refused: ${reservation.reason.replace("_", " ")}.`;
    emit({ type: "payment.rejected", provider: req.provider, code: reservation.reason, message });
    return { ok: false, code: reservation.reason, message, txHash: reservation.existing?.txHash ?? undefined };
  }
  const attempt = reservation.attempt;

  // 4. Sign only the single requirement that passed policy.
  let headers: Record<string, string>;
  try {
    const payload = await http.createPaymentPayload({ ...challenge, accepts: [requirement] });
    headers = http.encodePaymentSignatureHeader(payload);
  } catch (e) {
    await store.transition(attempt.id, "failed", { errorCode: "sign_failed" });
    return { ok: false, code: "sign_failed", message: errorMessage(e) };
  }
  emit({ type: "payment.authorized", provider: req.provider, payer: buyer.address });

  // 5. Paid retry. From here on, failure does not prove that no payment happened.
  await store.transition(attempt.id, "submitted");
  emit({ type: "payment.submitted", provider: req.provider });
  let paid: Response;
  try {
    paid = await safeFetch(req.url, { headers: { Accept: "application/json", ...headers }, timeoutMs: 45_000 });
  } catch (e) {
    await store.transition(attempt.id, "unknown", { errorCode: "network_error_after_submit" });
    return { ok: false, code: "settlement_unknown", message: `Settlement status unknown: ${errorMessage(e)}` };
  }

  if (paid.status === 402) {
    // The facilitator rejected verification; nothing was settled.
    const retry = http.getPaymentRequiredResponse((h) => paid.headers.get(h), await paid.json().catch(() => undefined));
    await store.transition(attempt.id, "failed", { errorCode: retry.error ?? "payment_rejected" });
    const message = describeRejection(retry.error);
    emit({ type: "payment.failed", provider: req.provider, code: retry.error ?? "payment_rejected", message });
    return { ok: false, code: retry.error ?? "payment_rejected", message };
  }

  let settle: ReturnType<typeof http.getPaymentSettleResponse> | undefined;
  try {
    settle = http.getPaymentSettleResponse((h) => paid.headers.get(h));
  } catch {
    settle = undefined;
  }
  if (!paid.ok || !settle?.success || !settle.transaction) {
    await store.transition(attempt.id, "unknown", { errorCode: settle?.errorReason ?? `http_${paid.status}` });
    const message = settle?.errorReason ?? `Provider returned HTTP ${paid.status} without a settlement receipt.`;
    emit({ type: "payment.failed", provider: req.provider, code: "settlement_unknown", message });
    return { ok: false, code: "settlement_unknown", message };
  }
  const txHash = settle.transaction;
  emit({ type: "payment.settled", provider: req.provider, txHash });

  // 6. Independent on-chain verification.
  const check = await verifySettlement({ txHash, from: buyer.address, to: requirement.payTo, amount });
  if (check.status !== "confirmed") {
    await store.transition(attempt.id, check.status === "unknown" ? "unknown" : "failed", { txHash, errorCode: check.status });
    emit({ type: "payment.failed", provider: req.provider, code: `receipt_${check.status}`, message: check.reason, txHash });
    return { ok: false, code: `receipt_${check.status}`, message: check.reason, txHash };
  }
  await store.transition(attempt.id, "settled", { txHash });

  const parsed = quoteSchema.safeParse(await paid.json().catch(() => null));
  if (!parsed.success) {
    emit({ type: "payment.confirmed", provider: req.provider, txHash, blockNumber: check.blockNumber });
    return { ok: false, code: "invalid_quote", message: "Payment confirmed, but the provider returned an invalid quote.", txHash };
  }
  emit({ type: "payment.confirmed", provider: req.provider, txHash, blockNumber: check.blockNumber });
  return { ok: true, quote: parsed.data, txHash, blockNumber: check.blockNumber };
}

function describeRejection(code: string | undefined): string {
  if (!code) return "The facilitator rejected the payment authorization.";
  if (code.includes("insufficient")) return "The demo wallet has insufficient test USDC.";
  return `The facilitator rejected the payment (${code}).`;
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message.slice(0, 200) : "Unknown error");
