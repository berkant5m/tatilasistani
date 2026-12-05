import "server-only";
import { getAddress } from "viem";
import { serverConfig } from "@/lib/config/server";
import { identityRegistryAbi, reputationRegistryAbi } from "@/lib/monad/abi";
import { publicClient } from "@/lib/monad/client";
import { IDENTITY_REGISTRY, REPUTATION_REGISTRY } from "@/lib/monad/constants";
import { parseFrontMatter } from "@/lib/markdown/frontmatter";
import { DEMO_PROVIDERS, getDemoProvider } from "@/lib/providers/catalog";
import { providerUrls } from "@/lib/providers/documents";
import { providerManifestSchema, registrationFileSchema, type Category } from "@/lib/providers/schemas";
import { assertTrusted, fetchJson, readLimitedText, safeFetch } from "./safe-fetch";
import type { DiscoveredAgent, DiscoveryResult } from "./types";

/**
 * Scoped, registry-backed discovery: for each configured agent ID, read owner,
 * agentURI and agentWallet from the ERC-8004 Identity Registry on Monad, then
 * resolve and validate the registration file and its linked travel manifest.
 * This is an index of known registrations, not a global search of all agents.
 */
const CACHE_TTL_MS = 30_000;
let cache: { at: number; result: DiscoveryResult } | undefined;

export async function discoverAgents(opts: { category?: Category; fresh?: boolean } = {}): Promise<DiscoveryResult> {
  if (!opts.fresh && cache && Date.now() - cache.at < CACHE_TTL_MS) return filter(cache.result, opts.category);

  const { agentIds, appUrl } = serverConfig();
  const registered = Object.entries(agentIds);
  const result: DiscoveryResult =
    registered.length > 0
      ? { agents: await Promise.all(registered.map(([slug, id]) => resolveRegistered(slug, id))), source: "registry", network: "eip155:10143", fetchedAt: new Date().toISOString() }
      : { agents: DEMO_PROVIDERS.map((p) => sampleAgent(p.slug, appUrl)), source: "catalog", network: "eip155:10143", fetchedAt: new Date().toISOString() };

  cache = { at: Date.now(), result };
  return filter(result, opts.category);
}

const filter = (r: DiscoveryResult, category?: Category): DiscoveryResult =>
  category ? { ...r, agents: r.agents.filter((a) => a.category === category) } : r;

function sampleAgent(slug: string, appUrl: string): DiscoveredAgent {
  const p = getDemoProvider(slug)!;
  const urls = providerUrls(appUrl, slug);
  return {
    slug,
    name: p.name,
    category: p.category,
    tagline: p.tagline,
    status: "sample",
    provenance: "Built-in sample catalog (not registered on-chain)",
    capabilities: ["list_offers", "get_quote"],
    manifestUrl: urls.manifest,
    endpoints: { offers: urls.offers, quote: urls.quote },
    payment: null,
    chain: null,
    error: null,
  };
}

async function resolveRegistered(slug: string, agentId: bigint): Promise<DiscoveredAgent> {
  const fallback = getDemoProvider(slug);
  const base: DiscoveredAgent = {
    slug,
    name: fallback?.name ?? slug,
    category: fallback?.category ?? "activity",
    tagline: fallback?.tagline ?? "",
    status: "unavailable",
    provenance: `ERC-8004 Identity Registry · agent #${agentId}`,
    capabilities: [],
    manifestUrl: "",
    endpoints: null,
    payment: null,
    chain: null,
    error: null,
  };

  try {
    const client = publicClient();
    const [owner, agentURI, agentWallet] = await Promise.all([
      client.readContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "ownerOf", args: [agentId] }),
      client.readContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "tokenURI", args: [agentId] }),
      client.readContract({ address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "getAgentWallet", args: [agentId] }),
    ]);
    const feedbackClients = await client
      .readContract({ address: REPUTATION_REGISTRY, abi: reputationRegistryAbi, functionName: "getClients", args: [agentId] })
      .then((c) => c.length)
      .catch(() => 0);
    const reputation = await readTripReputation(agentId);

    base.chain = {
      agentId: agentId.toString(),
      registry: IDENTITY_REGISTRY,
      owner: getAddress(owner),
      agentWallet: getAddress(agentWallet),
      agentURI,
      feedbackClients,
      reputation,
    };

    // Registration file (untrusted data; schema-validated).
    const registration = registrationFileSchema.parse(await fetchJson(agentURI));
    const manifestService = registration.services.find((s) => s.name === "travel-manifest");
    if (!manifestService) throw new Error("Registration has no travel-manifest service");
    base.name = registration.name.replace(/\s*\(demo\)$/, "");
    base.manifestUrl = assertTrusted(manifestService.endpoint).toString();

    // Travel manifest front matter (data only; body is never interpreted).
    const res = await safeFetch(base.manifestUrl, { headers: { Accept: "text/markdown" } });
    if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
    const manifest = providerManifestSchema.parse(parseFrontMatter(await readLimitedText(res)).data);

    if (manifest.provider_slug !== slug) throw new Error("Manifest slug does not match registration");
    if (manifest.registration && manifest.registration.agent_id !== agentId.toString()) {
      throw new Error("Manifest references a different agent ID");
    }
    assertTrusted(manifest.endpoints.offers);
    assertTrusted(manifest.endpoints.quote);

    return {
      ...base,
      category: manifest.category,
      status: "registered",
      capabilities: manifest.capabilities,
      endpoints: manifest.endpoints,
      payment: { protocol: "x402", price: manifest.payment.price, asset: manifest.payment.asset, network: manifest.payment.network },
    };
  } catch (error) {
    return { ...base, error: error instanceof Error ? error.message.slice(0, 200) : "Unknown error" };
  }
}

/** Average star rating from trips sealed through our TripProof contract (stars = value / 20). */
async function readTripReputation(agentId: bigint): Promise<{ count: number; stars: number } | null> {
  const proof = serverConfig().tripProof;
  if (!proof) return null;
  try {
    const [, , values, decimals] = await publicClient().readContract({
      address: REPUTATION_REGISTRY,
      abi: reputationRegistryAbi,
      functionName: "readAllFeedback",
      args: [agentId, [proof], "trip", "tatilasistani", false],
    });
    if (values.length === 0) return { count: 0, stars: 0 };
    const total = values.reduce((sum, v, i) => sum + Number(v) / 10 ** decimals[i], 0);
    return { count: values.length, stars: Math.round((total / values.length / 20) * 10) / 10 };
  } catch {
    return null;
  }
}
