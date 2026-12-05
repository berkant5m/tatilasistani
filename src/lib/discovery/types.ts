/** Client-safe shape of a discovered service agent. bigint IDs are serialized as strings. */
import type { Category } from "@/lib/providers/schemas";

export type AgentStatus = "registered" | "sample" | "unavailable";

export interface DiscoveredAgent {
  slug: string;
  name: string;
  category: Category;
  tagline: string;
  status: AgentStatus;
  /** Where the data came from, shown verbatim in the UI. */
  provenance: string;
  capabilities: string[];
  manifestUrl: string;
  endpoints: { offers: string; quote: string } | null;
  payment: { protocol: "x402"; price: string; asset: string; network: string } | null;
  chain: {
    agentId: string;
    registry: string;
    owner: string;
    agentWallet: string;
    agentURI: string;
    feedbackClients: number;
    /** Ratings left through TripProof after sealed trips (ERC-8004 Reputation Registry). */
    reputation: { count: number; stars: number } | null;
  } | null;
  error: string | null;
}

export interface DiscoveryResult {
  agents: DiscoveredAgent[];
  source: "registry" | "catalog";
  network: "eip155:10143";
  fetchedAt: string;
}
