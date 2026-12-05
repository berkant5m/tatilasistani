import "server-only";
import { parseEventLogs, type Hash } from "viem";
import { erc20Abi } from "@/lib/monad/abi";
import { publicClient } from "@/lib/monad/client";
import { TEST_USDC } from "@/lib/monad/constants";

export type ReceiptCheck =
  | { status: "confirmed"; blockNumber: string }
  | { status: "reverted" | "mismatch"; reason: string }
  | { status: "unknown"; reason: string };

/**
 * Independently verifies a settlement on Monad: the transaction must succeed
 * and contain a test-USDC Transfer from the buyer to the payee for the exact
 * amount. A timeout is reported as "unknown" — never as "not paid".
 */
export async function verifySettlement(args: { txHash: string; from: string; to: string; amount: bigint }): Promise<ReceiptCheck> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(args.txHash)) return { status: "mismatch", reason: "Malformed transaction hash" };
  try {
    const receipt = await publicClient().waitForTransactionReceipt({ hash: args.txHash as Hash, timeout: 20_000, pollingInterval: 400 });
    if (receipt.status !== "success") return { status: "reverted", reason: "Transaction reverted on-chain" };

    const transfers = parseEventLogs({ abi: erc20Abi, eventName: "Transfer", logs: receipt.logs }).filter(
      (log) => log.address.toLowerCase() === TEST_USDC.toLowerCase(),
    );
    const match = transfers.find(
      (t) =>
        t.args.from.toLowerCase() === args.from.toLowerCase() &&
        t.args.to.toLowerCase() === args.to.toLowerCase() &&
        t.args.value === args.amount,
    );
    if (!match) return { status: "mismatch", reason: "No matching test-USDC transfer in the receipt" };
    return { status: "confirmed", blockNumber: receipt.blockNumber.toString() };
  } catch (error) {
    return { status: "unknown", reason: error instanceof Error ? error.message.slice(0, 160) : "Receipt lookup failed" };
  }
}
