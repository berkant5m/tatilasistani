import "server-only";
import { x402ResourceServer, HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import type { RouteConfig } from "@x402/next";
import { serverConfig } from "@/lib/config/server";
import { MONAD_TESTNET_CAIP2 } from "@/lib/monad/constants";
import { QUOTE_PRICE_USD } from "@/lib/providers/catalog";

/**
 * x402 v2 resource server for the provider quote endpoints, settling through
 * the Monad facilitator. @x402/evm >= 2.28 ships Monad Testnet USDC in its
 * asset table, so a "$0.01" price resolves to 10000 atomic test USDC.
 */
let server: x402ResourceServer | undefined;

export function resourceServer(): x402ResourceServer {
  if (!server) {
    const facilitator = new HTTPFacilitatorClient({ url: serverConfig().facilitatorUrl });
    server = new x402ResourceServer(facilitator).register(MONAD_TESTNET_CAIP2, new ExactEvmScheme());
  }
  return server;
}

export function quoteRouteConfig(): RouteConfig | undefined {
  const { payTo } = serverConfig();
  if (!payTo) return undefined;
  return {
    accepts: {
      scheme: "exact",
      network: MONAD_TESTNET_CAIP2,
      payTo,
      price: `$${QUOTE_PRICE_USD}`,
      maxTimeoutSeconds: 120,
    },
    description: "Firm-format sample travel quote from a fictional tatilasistanı demo provider",
    mimeType: "application/json",
  };
}
