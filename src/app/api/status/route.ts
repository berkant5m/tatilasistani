import { NextResponse } from "next/server";
import { formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { liveReadiness, serverConfig } from "@/lib/config/server";
import { noStore } from "@/lib/http/json";
import { erc20Abi } from "@/lib/monad/abi";
import { publicClient } from "@/lib/monad/client";
import { MONAD_TESTNET_CHAIN_ID, TEST_USDC } from "@/lib/monad/constants";
import { formatUnitsTrimmed } from "@/lib/money";
import { liveAccess } from "@/lib/payments/access";
import { storeIsDurable } from "@/lib/store";
import { ensureSession } from "@/lib/session";

/** Network + configuration status for the settings page. Public addresses only. */
export async function GET() {
  const config = serverConfig();
  const session = await ensureSession();
  const buyer = config.buyerKey ? privateKeyToAccount(config.buyerKey).address : null;

  let chain: { ok: boolean; chainId?: number; blockNumber?: string; error?: string } = { ok: false };
  let balances: { buyerUsdc?: string; providerMon?: string } = {};
  try {
    const client = publicClient();
    const [chainId, blockNumber, buyerUsdc, providerMon] = await Promise.all([
      client.getChainId(),
      client.getBlockNumber(),
      buyer ? client.readContract({ address: TEST_USDC, abi: erc20Abi, functionName: "balanceOf", args: [buyer] }) : null,
      config.payTo ? client.getBalance({ address: config.payTo }) : null,
    ]);
    chain = { ok: chainId === MONAD_TESTNET_CHAIN_ID, chainId, blockNumber: blockNumber.toString() };
    balances = {
      buyerUsdc: buyerUsdc === null ? undefined : formatUnitsTrimmed(buyerUsdc),
      providerMon: providerMon === null ? undefined : Number(formatEther(providerMon)).toFixed(4),
    };
  } catch (e) {
    chain = { ok: false, error: e instanceof Error ? e.message.slice(0, 160) : "RPC error" };
  }

  return NextResponse.json(
    {
      chain,
      balances,
      addresses: { buyer, provider: config.payTo ?? null, tripProof: config.tripProof ?? null },
      readiness: liveReadiness(config),
      durableStore: storeIsDurable(),
      access: liveAccess(session),
      operator: session?.operator ?? false,
      /** Public by design: visitors copy it from Settings to try live mode. */
      demoCode: config.demoCode ?? null,
      agentIds: Object.fromEntries(Object.entries(config.agentIds).map(([k, v]) => [k, v.toString()])),
    },
    { headers: noStore },
  );
}
