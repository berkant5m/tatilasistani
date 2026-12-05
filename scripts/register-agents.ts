/**
 * Registers the three demo provider agents in the ERC-8004 Identity Registry
 * on Monad Testnet (or updates their agentURI), using the provider testnet key.
 *
 *   npx tsx --env-file=.env.local scripts/register-agents.ts            # register missing
 *   npx tsx --env-file=.env.local scripts/register-agents.ts --update   # also fix changed URIs
 *
 * Requires AGENT_METADATA_ORIGIN = the public HTTPS origin serving
 * /api/providers/<slug>/registration (the deployed app). The script verifies
 * each registration file is publicly reachable before writing on-chain.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, formatEther, http, parseEventLogs, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { identityRegistryAbi } from "../src/lib/monad/abi";
import { DEFAULT_MONAD_RPC_URL, IDENTITY_REGISTRY, MONAD_EXPLORER_URL, MONAD_TESTNET_CHAIN_ID } from "../src/lib/monad/constants";

const SLUGS = ["azure-bay-hotels", "bluewater-boat", "coastal-transfers"] as const;
const update = process.argv.includes("--update");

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
  const origin = new URL(required("AGENT_METADATA_ORIGIN")).origin;
  if (!origin.startsWith("https://")) throw new Error("AGENT_METADATA_ORIGIN must be HTTPS");
  const account = privateKeyToAccount(required("PROVIDER_PRIVATE_KEY") as Hex);
  const pub = createPublicClient({ chain, transport: http() });
  const wallet = createWalletClient({ chain, account, transport: http() });

  const chainId = await pub.getChainId();
  if (chainId !== MONAD_TESTNET_CHAIN_ID) throw new Error(`Wrong chain ${chainId}`);
  const code = await pub.getCode({ address: IDENTITY_REGISTRY });
  if (!code || code === "0x") throw new Error("Identity Registry has no bytecode on this chain");
  const balance = await pub.getBalance({ address: account.address });
  console.log(`Provider ${account.address} · ${formatEther(balance)} MON`);
  if (balance === 0n) throw new Error("Provider wallet has no MON. Fund it at https://faucet.monad.xyz");

  const existing = new Map(
    (process.env.AGENT_IDS ?? "")
      .split(",")
      .filter(Boolean)
      .map((p) => p.split(":") as [string, string]),
  );

  for (const slug of SLUGS) {
    const uri = `${origin}/api/providers/${slug}/registration`;
    const res = await fetch(uri, { redirect: "error" });
    const json = (await res.json().catch(() => null)) as { type?: string } | null;
    if (!res.ok || json?.type !== "https://eips.ethereum.org/EIPS/eip-8004#registration-v1") {
      throw new Error(`Registration file not publicly reachable/valid: ${uri} (HTTP ${res.status})`);
    }

    const known = existing.get(slug);
    if (known !== undefined) {
      const id = BigInt(known);
      const [owner, current] = await Promise.all([
        pub.readContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "ownerOf", args: [id] }),
        pub.readContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "tokenURI", args: [id] }),
      ]);
      if (owner.toLowerCase() !== account.address.toLowerCase()) throw new Error(`${slug} #${id} is owned by ${owner}`);
      if (current === uri) {
        console.log(`✓ ${slug} #${id} already registered with the current URI`);
        continue;
      }
      if (!update) {
        console.log(`! ${slug} #${id} URI differs (${current}); re-run with --update`);
        continue;
      }
      const hash = await wallet.writeContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "setAgentURI", args: [id, uri] });
      const receipt = await pub.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`setAgentURI reverted: ${hash}`);
      console.log(`✓ ${slug} #${id} URI updated · ${MONAD_EXPLORER_URL}/tx/${hash}`);
      continue;
    }

    const hash = await wallet.writeContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "register", args: [uri] });
    const receipt = await pub.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`register reverted: ${hash}`);
    const [event] = parseEventLogs({ abi: identityRegistryAbi, eventName: "Registered", logs: receipt.logs });
    if (!event) throw new Error(`No Registered event in ${hash}`);
    existing.set(slug, event.args.agentId.toString());
    console.log(`✓ ${slug} registered as agent #${event.args.agentId} · ${MONAD_EXPLORER_URL}/tx/${hash}`);
  }

  const line = `AGENT_IDS=${SLUGS.filter((s) => existing.has(s)).map((s) => `${s}:${existing.get(s)}`).join(",")}`;
  const env = readFileSync(".env.local", "utf8");
  writeFileSync(".env.local", /^AGENT_IDS=.*$/m.test(env) ? env.replace(/^AGENT_IDS=.*$/m, line) : `${env.trimEnd()}\n${line}\n`);
  console.log(`\n${line}\nSaved to .env.local — also set it in the Vercel project environment and redeploy.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
