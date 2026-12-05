import "server-only";
import { BaseError, ContractFunctionRevertedError, createWalletClient, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { serverConfig } from "@/lib/config/server";
import { monadTestnet, publicClient } from "./client";
import { tripProofAbi } from "./trip-proof-abi";
import { tripDocumentHash, tripKey } from "@/lib/trip/proof";

export interface SealRequest {
  tripId: string;
  markdown: string;
  ratings: Array<{ agentId: bigint; stars: number }>;
  payments: Hex[];
}

export type SealOutcome =
  | { ok: true; txHash: Hex; blockNumber: string; tripHash: Hex; contract: Address; sealedAt: string }
  | { ok: false; status: number; code: string; message: string };

/**
 * Seals a trip through the TripProof contract, signed by the traveler-agent
 * (buyer) wallet, which is the contract's allowlisted recorder. One transaction
 * stores the trip hash and writes one ERC-8004 rating per agent.
 */
export async function sealTrip(req: SealRequest): Promise<SealOutcome> {
  const { tripProof, buyerKey, rpcUrl } = serverConfig();
  if (!tripProof || !buyerKey) return { ok: false, status: 503, code: "not_configured", message: "Trip sealing is not configured." };

  const client = publicClient();
  const tripId = tripKey(req.tripId);
  const tripHash = tripDocumentHash(req.markdown);

  if (await client.readContract({ address: tripProof, abi: tripProofAbi, functionName: "isSealed", args: [tripId] })) {
    return { ok: false, status: 409, code: "already_sealed", message: "This trip is already sealed on Monad." };
  }

  // Only real, successful Monad transactions can be referenced as payments.
  const receipts = await Promise.all(req.payments.map((hash) => client.getTransactionReceipt({ hash }).catch(() => null)));
  if (receipts.some((r) => r?.status !== "success")) {
    return { ok: false, status: 400, code: "unknown_payment", message: "A payment transaction was not found on Monad Testnet." };
  }

  const account = privateKeyToAccount(buyerKey);
  const args = [tripId, tripHash, req.ratings.map((r) => r.agentId), req.ratings.map((r) => r.stars), req.payments, ""] as const;
  try {
    const { request } = await client.simulateContract({ account, address: tripProof, abi: tripProofAbi, functionName: "sealTrip", args });
    const wallet = createWalletClient({ account, chain: monadTestnet, transport: http(rpcUrl, { timeout: 15_000 }) });
    const txHash = await wallet.writeContract(request);
    const receipt = await client.waitForTransactionReceipt({ hash: txHash, timeout: 60_000 });
    if (receipt.status !== "success") return { ok: false, status: 502, code: "reverted", message: "The seal transaction reverted." };
    return { ok: true, txHash, blockNumber: receipt.blockNumber.toString(), tripHash, contract: tripProof, sealedAt: new Date().toISOString() };
  } catch (e) {
    const revert = e instanceof BaseError ? e.walk((err) => err instanceof ContractFunctionRevertedError) : null;
    const reason = revert instanceof ContractFunctionRevertedError ? (revert.data?.errorName ?? revert.reason) : undefined;
    return { ok: false, status: 502, code: "seal_failed", message: reason ? `Contract rejected the seal: ${reason}.` : "Could not send the seal transaction." };
  }
}
