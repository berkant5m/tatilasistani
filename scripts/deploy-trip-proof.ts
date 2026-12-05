/**
 * Deploys TripProof to Monad Testnet from the provider wallet (owner) and
 * allowlists the traveler-agent (buyer) wallet as the only recorder.
 *
 *   npm run contracts:compile
 *   npm run contracts:deploy
 *
 * Saves TRIP_PROOF_ADDRESS to .env.local, then tries to verify the source on
 * Sourcify (MonadVision reads verified sources from it).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, formatEther, http, type Abi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { DEFAULT_MONAD_RPC_URL, MONAD_EXPLORER_URL, MONAD_TESTNET_CHAIN_ID, REPUTATION_REGISTRY } from "../src/lib/monad/constants";

const SOURCIFY_URL = process.env.SOURCIFY_URL || "https://sourcify-api-monad.blockvision.org";

const chain = defineChain({
  id: MONAD_TESTNET_CHAIN_ID,
  name: "Monad Testnet",
  nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
  rpcUrls: { default: { http: [process.env.MONAD_RPC_URL || DEFAULT_MONAD_RPC_URL] } },
});

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is required`);
  return v;
}

async function main() {
  const { abi, bytecode } = JSON.parse(readFileSync("contracts/out/TripProof.json", "utf8")) as { abi: Abi; bytecode: Hex };
  const owner = privateKeyToAccount(required("PROVIDER_PRIVATE_KEY") as Hex);
  const recorder = privateKeyToAccount(required("BUYER_PRIVATE_KEY") as Hex).address;
  const pub = createPublicClient({ chain, transport: http() });
  const wallet = createWalletClient({ chain, account: owner, transport: http() });

  if ((await pub.getChainId()) !== MONAD_TESTNET_CHAIN_ID) throw new Error("RPC is not Monad Testnet");
  const registryCode = await pub.getCode({ address: REPUTATION_REGISTRY });
  if (!registryCode || registryCode === "0x") throw new Error("Reputation Registry has no bytecode on this chain");
  const balance = await pub.getBalance({ address: owner.address });
  console.log(`Owner ${owner.address} · ${formatEther(balance)} MON\nRecorder ${recorder}`);
  if (balance === 0n) throw new Error("Owner wallet has no MON. Fund it at https://faucet.monad.xyz");

  const hash = await wallet.deployContract({ abi, bytecode, args: [REPUTATION_REGISTRY, recorder] });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`Deployment failed: ${hash}`);
  const address = receipt.contractAddress;
  console.log(`✓ TripProof deployed at ${address}\n  ${MONAD_EXPLORER_URL}/tx/${hash}`);

  const line = `TRIP_PROOF_ADDRESS=${address}`;
  const env = readFileSync(".env.local", "utf8");
  writeFileSync(".env.local", /^TRIP_PROOF_ADDRESS=.*$/m.test(env) ? env.replace(/^TRIP_PROOF_ADDRESS=.*$/m, line) : `${env.trimEnd()}\n${line}\n`);
  console.log(`\n${line}\nSaved to .env.local — also set it in the Vercel project environment and redeploy.`);

  try {
    const res = await fetch(`${SOURCIFY_URL}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        address,
        chain: String(MONAD_TESTNET_CHAIN_ID),
        files: {
          "metadata.json": readFileSync("contracts/out/TripProof.metadata.json", "utf8"),
          "contracts/TripProof.sol": readFileSync("contracts/TripProof.sol", "utf8"),
        },
      }),
    });
    const text = await res.text();
    console.log(res.ok ? `✓ Source verified on Sourcify` : `! Sourcify verification failed (HTTP ${res.status}): ${text.slice(0, 200)}`);
  } catch (e) {
    console.log(`! Sourcify verification skipped: ${e instanceof Error ? e.message : e}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
