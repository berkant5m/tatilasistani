/**
 * Public provider documents: the `travel.md` manifest and the ERC-8004 agent
 * registration file. Both are generated from the catalog and the deployment's
 * public base URL. They never contain secrets or traveler data.
 */
import { serializeFrontMatter } from "@/lib/markdown/frontmatter";
import { IDENTITY_REGISTRY_CAIP10 } from "@/lib/monad/constants";
import { QUOTE_PRICE_USD, type DemoProvider } from "./catalog";
import type { ProviderManifest } from "./schemas";

export const providerUrls = (appUrl: string, slug: string) => {
  const base = `${appUrl}/api/providers/${slug}`;
  return {
    manifest: `${base}/manifest`,
    registration: `${base}/registration`,
    offers: `${base}/offers`,
    quote: `${base}/quote`,
    image: `${appUrl}/brand/agent-${slug}.svg`,
  };
};

/** Last time the manifest format or catalog changed. Static on purpose: no fake "live" timestamps. */
const MANIFEST_UPDATED_AT = "2026-12-05T00:00:00.000Z";

export function buildManifest(provider: DemoProvider, appUrl: string, agentId: bigint | undefined): string {
  const urls = providerUrls(appUrl, provider.slug);
  const data: ProviderManifest = {
    schema: "tatilasistani/provider@0.1",
    provider_slug: provider.slug,
    name: provider.name,
    category: provider.category,
    demo: true,
    capabilities: ["list_offers", "get_quote"],
    endpoints: { offers: urls.offers, quote: urls.quote },
    payment: {
      protocol: "x402",
      network: "eip155:10143",
      asset: "test-usdc",
      price: QUOTE_PRICE_USD,
      applies_to: "get_quote",
    },
    sample_data: true,
    registration:
      agentId === undefined ? null : { agent_registry: IDENTITY_REGISTRY_CAIP10, agent_id: agentId.toString() },
    updated_at: MANIFEST_UPDATED_AT,
  };

  const body = [
    `# ${provider.name}`,
    "",
    provider.description,
    "",
    "## Actions",
    "- `list_offers` — free. Returns sample offers with indicative EUR prices.",
    `- \`get_quote\` — paid via x402 (${QUOTE_PRICE_USD} test USDC on Monad Testnet). Returns a firm-format sample quote.`,
    "",
    "## Disclosure",
    "Fictional provider. Sample data only. No reservation, booking or real-world payment is ever made.",
  ].join("\n");

  return serializeFrontMatter(data as unknown as Record<string, unknown>, body);
}

/** ERC-8004 registration file (type registration-v1). */
export function buildRegistration(provider: DemoProvider, appUrl: string, agentId: bigint | undefined) {
  const urls = providerUrls(appUrl, provider.slug);
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: `${provider.name} (demo)`,
    description: `${provider.description} Pricing: get_quote costs ${QUOTE_PRICE_USD} test USDC via x402 on Monad Testnet.`,
    image: urls.image,
    services: [
      { name: "web", endpoint: `${appUrl}/app/network` },
      { name: "travel-manifest", endpoint: urls.manifest, version: "tatilasistani/provider@0.1" },
    ],
    x402Support: true,
    active: true,
    registrations:
      agentId === undefined ? [] : [{ agentId: Number(agentId), agentRegistry: IDENTITY_REGISTRY_CAIP10 }],
    supportedTrust: ["reputation"],
  };
}
