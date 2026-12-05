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
  | { ok: true; txHash: Hex | null; blockNumber: string | null; tripHash: Hex; contract: Address; sealedAt: string }
  | { ok: false; status: number; code: string; message: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Seals a trip through the TripProof contract, signed by the traveler-agent
 * (buyer) wallet, which is the contract's allowlisted recorder. One transaction
 * stores the trip hash and writes one ERC-8004 rating per agent.
 *
 * The chain is the source of truth: if the RPC fails after sending, or the
 * trip was already sealed with this exact document, the on-chain seal is
 * read back instead of reporting a false failure.
 */
export async function sealTrip(req: SealRequest): Promise<SealOutcome> {
  const { tripProof, buyerKey, rpcUrl } = serverConfig();
  if (!tripProof || !buyerKey) return { ok: false, status: 503, code: "not_configured", message: "Trip sealing is not configured." };

  const client = publicClient();
  const tripId = tripKey(req.tripId);
  const tripHash = tripDocumentHash(req.markdown);

  const readSeal = async () => {
    const [hash, , sealedAt] = await client.readContract({ address: tripProof, abi: tripProofAbi, functionName: "seals", args: [tripId] });
    return sealedAt === 0n ? null : { hash, sealedAt: new Date(Number(sealedAt) * 1000).toISOString() };
  };
  const recovered = (seal: { sealedAt: string }, txHash: Hex | null = null, blockNumber: string | null = null): SealOutcome => ({
    ok: true, txHash, blockNumber, tripHash, contract: tripProof, sealedAt: seal.sealedAt,
  });

  const existing = await readSeal();
  if (existing) {
    if (existing.hash === tripHash) return recovered(existing);
    return { ok: false, status: 409, code: "already_sealed", message: "This trip was already sealed with a different document." };
  }

  // Only real, successful Monad transactions can be referenced as payments.
  const receipts = await Promise.all(req.payments.map((hash) => client.getTransactionReceipt({ hash }).catch(() => null)));
  if (receipts.some((r) => r?.status !== "success")) {
    return { ok: false, status: 400, code: "unknown_payment", message: "A payment transaction was not found on Monad Testnet." };
  }

  const account = privateKeyToAccount(buyerKey);
  const args = [tripId, tripHash, req.ratings.map((r) => r.agentId), req.ratings.map((r) => r.stars), req.payments, ""] as const;

  let request;
  try {
    ({ request } = await client.simulateContract({ account, address: tripProof, abi: tripProofAbi, functionName: "sealTrip", args }));
  } catch (e) {
    const revert = e instanceof BaseError ? e.walk((err) => err instanceof ContractFunctionRevertedError) : null;
    const reason = revert instanceof ContractFunctionRevertedError ? (revert.data?.errorName ?? revert.reason) : undefined;
    console.error("[seal] simulate failed:", errorText(e));
    return { ok: false, status: 502, code: "seal_failed", message: reason ? `Contract rejected the seal: ${reason}.` : "Monad did not accept the seal. Please try again." };
  }

  let txHash: Hex | null = null;
  try {
    const wallet = createWalletClient({ account, chain: monadTestnet, transport: http(rpcUrl, { timeout: 20_000, retryCount: 2 }) });
    txHash = await wallet.writeContract(request);
    const receipt = await client.waitForTransactionReceipt({ hash: txHash, timeout: 45_000, retryCount: 10 });
    if (receipt.status !== "success") return { ok: false, status: 502, code: "reverted", message: "The seal transaction reverted." };
    return recovered({ sealedAt: new Date().toISOString() }, txHash, receipt.blockNumber.toString());
  } catch (e) {
    console.error("[seal] send/receipt failed:", errorText(e), txHash ?? "no tx hash");
  }

  // The transaction may have landed even though the RPC call failed.
  for (let i = 0; i < 6; i++) {
    await sleep(1_500);
    const seal = await readSeal().catch(() => null);
    if (seal?.hash === tripHash) return recovered(seal, txHash);
  }
  return { ok: false, status: 502, code: "seal_failed", message: "Could not confirm the seal on Monad. Please try again in a moment." };
}

const errorText = (e: unknown) => (e instanceof BaseError ? e.shortMessage : e instanceof Error ? e.message : String(e)).slice(0, 300);
