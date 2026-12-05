/**
 * Events streamed from the server to the workspace (NDJSON). The UI renders
 * only these facts — every step reflects real work that happened server-side.
 */
import type { DiscoveredAgent } from "@/lib/discovery/types";
import type { Category, Offer, Quote } from "@/lib/providers/schemas";
import type { PermissionView } from "@/lib/payments/types";
import type { TripIntent } from "./intent";

export type StepId = "memory" | "discover" | "offers" | "approval" | "payment" | "trip";
export type StepStatus = "active" | "done" | "error" | "skipped";

export interface SelectedOffer {
  agentSlug: string;
  agentName: string;
  agentId: string | null;
  category: Category;
  offer: Offer;
  indicativeTotalMinor: number;
  quoteUrl: string;
  /** Real x402 challenge observed for this quote endpoint (unpaid request). */
  challenge: { amountAtomic: string; payTo: string; network: string; asset: string } | null;
}

export type PaymentEvent =
  | { type: "payment.requested"; provider: string; amountAtomic: string; payTo: string; network: string; asset: string; resource: string }
  | { type: "payment.rejected"; provider: string; code: string; message: string }
  | { type: "payment.authorized"; provider: string; payer: string }
  | { type: "payment.submitted"; provider: string }
  | { type: "payment.settled"; provider: string; txHash: string }
  | { type: "payment.confirmed"; provider: string; txHash: string; blockNumber: string }
  | { type: "payment.failed"; provider: string; code: string; message: string; txHash?: string };

export type AgentEvent =
  | { type: "step"; step: StepId; status: StepStatus; detail?: string }
  | { type: "log"; message: string }
  | { type: "intent"; intent: TripIntent; planner: "scripted" }
  | { type: "agents"; agents: DiscoveredAgent[]; source: "registry" | "catalog" }
  | { type: "offers"; provider: string; offers: Offer[] }
  | { type: "selection"; selected: SelectedOffer[]; indicativeTotalMinor: number; withinBudget: boolean }
  | { type: "live"; allowed: boolean; mode?: "operator" | "demo" | "public"; reason?: string; demoCode?: string }
  | { type: "permission"; permission: PermissionView }
  | { type: "quote"; provider: string; quote: Quote; txHash: string; blockNumber: string }
  | PaymentEvent
  | { type: "error"; code: string; message: string }
  | { type: "done" };
