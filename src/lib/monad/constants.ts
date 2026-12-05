/**
 * Monad Testnet constants. Client-safe (no secrets).
 * Every value was verified against official sources and the live testnet on
 * 2026-12-05 — see docs/monad-integration-notes.md before changing any of them.
 */
import type { Address } from "viem";

export const MONAD_TESTNET_CHAIN_ID = 10143;
export const MONAD_TESTNET_CAIP2 = "eip155:10143" as const;

export const DEFAULT_MONAD_RPC_URL = "https://testnet-rpc.monad.xyz";
export const MONAD_EXPLORER_URL = "https://testnet.monadvision.com";

/** ERC-8004 registries on Monad Testnet (source: erc-8004/erc-8004-contracts README). */
export const IDENTITY_REGISTRY: Address = "0x8004A818BFB912233c491871b3d84c89A494BD9e";
export const REPUTATION_REGISTRY: Address = "0x8004B663056A597Dffe9eCcC1965A193B7388713";

/** Circle test USDC on Monad Testnet. EIP-712 domain: { name: "USDC", version: "2" }. */
export const TEST_USDC: Address = "0x534b2f3A21130d7a60830c2Df862319e593943A3";
export const TEST_USDC_DECIMALS = 6;

export const DEFAULT_X402_FACILITATOR_URL = "https://x402-facilitator.molandak.org";

export const explorer = {
  tx: (hash: string) => `${MONAD_EXPLORER_URL}/tx/${hash}`,
  address: (address: string) => `${MONAD_EXPLORER_URL}/address/${address}`,
};

/** `eip155:10143:0x…` — the agentRegistry identifier used in ERC-8004 registration files. */
export const IDENTITY_REGISTRY_CAIP10 = `${MONAD_TESTNET_CAIP2}:${IDENTITY_REGISTRY}` as const;
