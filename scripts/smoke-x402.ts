/**
 * Standalone x402 smoke test: buys one premium quote from a running app using
 * the buyer testnet key and the official SDK, then prints the settlement.
 * Bypasses the app's approval flow on purpose — operator use only.
 *
 *   npx tsx --env-file=.env.local scripts/smoke-x402.ts [baseUrl]
 */
import { x402Client, x402HTTPClient, wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";

async function main() {
  const base = process.argv[2] ?? "http://localhost:3000";
  const key = process.env.BUYER_PRIVATE_KEY as Hex | undefined;
  if (!key) throw new Error("BUYER_PRIVATE_KEY is required");
  const account = privateKeyToAccount(key);
  const client = new x402Client().register("eip155:10143", new ExactEvmScheme(account));
  const pay = wrapFetchWithPayment(fetch, client);

  const url = `${base}/api/providers/azure-bay-hotels/quote?offer=sea-view-deluxe&nights=5&guests=2`;
  console.log(`Buyer ${account.address}\nGET ${url}`);
  const res = await pay(url);
  const result = await new x402HTTPClient(client).processResponse(res);
  console.log("HTTP", res.status, "payment:", result.paymentStatus);
  const settle = new x402HTTPClient(client).getPaymentSettleResponse((h) => res.headers.get(h));
  console.log("settlement:", settle);
  if (settle?.transaction) console.log(`explorer: https://testnet.monadvision.com/tx/${settle.transaction}`);
  console.log("body:", JSON.stringify(result.body).slice(0, 300));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
