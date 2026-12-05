import "server-only";
import { createPublicClient, defineChain, http, type PublicClient } from "viem";
import { serverConfig } from "@/lib/config/server";
import { DEFAULT_MONAD_RPC_URL, MONAD_EXPLORER_URL, MONAD_TESTNET_CHAIN_ID } from "./constants";

/** viem's bundled monadTestnet has an outdated explorer URL, so the chain is defined here. */
export const monadTestnet = defineChain({
  id: MONAD_TESTNET_CHAIN_ID,
  name: "Monad Testnet",
  nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
  rpcUrls: { default: { http: [DEFAULT_MONAD_RPC_URL] } },
  blockExplorers: { default: { name: "MonadVision", url: MONAD_EXPLORER_URL } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
  blockTime: 300,
  testnet: true,
});

let client: PublicClient | undefined;

export function publicClient(): PublicClient {
  client ??= createPublicClient({
    chain: monadTestnet,
    transport: http(serverConfig().rpcUrl, { timeout: 8_000, retryCount: 2, batch: true }),
    batch: { multicall: true },
    pollingInterval: 400,
  }) as PublicClient;
  return client;
}

/** Fails closed if the RPC is not actually Monad Testnet. */
export async function assertMonadTestnet(): Promise<void> {
  const id = await publicClient().getChainId();
  if (id !== MONAD_TESTNET_CHAIN_ID) throw new Error(`Wrong chain: expected ${MONAD_TESTNET_CHAIN_ID}, got ${id}`);
}
