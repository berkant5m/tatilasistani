/**
 * Trip model + deterministic itinerary builder + `trip.md` export
 * (schema tatilasistani/trip@0.1). Built only from offers and quotes actually
 * returned by providers; payments list only verified on-chain settlements.
 */
import { serializeFrontMatter } from "@/lib/markdown/frontmatter";
import type { SelectedOffer } from "@/lib/agent/events";
import type { TripIntent } from "@/lib/agent/intent";
import { explorer } from "@/lib/monad/constants";
import { formatEur, formatUsdc } from "@/lib/money";
import type { Category, Quote } from "@/lib/providers/schemas";

export interface TripItem {
  category: Category;
  agentSlug: string;
  agentName: string;
  agentId: string | null;
  offerId: string;
  title: string;
  summary: string;
  totalMinor: number;
  priceSource: "paid-quote" | "indicative";
  quoteId: string | null;
  validUntil: string | null;
}

export interface TripPayment {
  provider: string;
  txHash: string;
  blockNumber: string;
  amountAtomic: string;
}

/** A trip sealed on Monad through the TripProof contract. */
export interface TripSeal {
  /** null when the seal was recovered from the contract without its transaction hash. */
  txHash: string | null;
  blockNumber: string | null;
  /** keccak256 of the sealed trip.md (see `sealSource`). */
  tripHash: string;
  contract: string;
  sealedAt: string;
  ratings: Array<{ agentId: string; agentName: string; stars: number }>;
}

export interface Trip {
  id: string;
  schema: "tatilasistani/trip@0.1";
  createdAt: string;
  title: string;
  destination: string;
  request: string;
  nights: number;
  guests: number;
  budgetMinor: number;
  totalMinor: number;
  items: TripItem[];
  itinerary: Array<{ day: number; title: string; items: string[] }>;
  payments: TripPayment[];
  planner: "scripted";
  status: "demo-plan";
  proof?: TripSeal;
}

export function buildTrip(args: {
  id: string;
  request: string;
  intent: TripIntent;
  selected: SelectedOffer[];
  quotes: Record<string, { quote: Quote; txHash: string; blockNumber: string; amountAtomic: string }>;
  now: Date;
}): Trip {
  const { intent, selected, quotes } = args;
  const items: TripItem[] = selected.map((s) => {
    const paid = quotes[s.agentSlug];
    return {
      category: s.category,
      agentSlug: s.agentSlug,
      agentName: s.agentName,
      agentId: s.agentId,
      offerId: s.offer.id,
      title: s.offer.title,
      summary: s.offer.summary,
      totalMinor: paid ? paid.quote.totalMinor : s.indicativeTotalMinor,
      priceSource: paid ? "paid-quote" : "indicative",
      quoteId: paid?.quote.quoteId ?? null,
      validUntil: paid?.quote.validUntil ?? null,
    };
  });

  return {
    id: args.id,
    schema: "tatilasistani/trip@0.1",
    createdAt: args.now.toISOString(),
    title: `${intent.destination} getaway`,
    destination: intent.destination,
    request: args.request,
    nights: intent.nights,
    guests: intent.guests,
    budgetMinor: intent.budgetMinor,
    totalMinor: items.reduce((sum, i) => sum + i.totalMinor, 0),
    items,
    itinerary: buildItinerary(intent.nights, items),
    payments: Object.entries(quotes).map(([provider, q]) => ({ provider, txHash: q.txHash, blockNumber: q.blockNumber, amountAtomic: q.amountAtomic })),
    planner: "scripted",
    status: "demo-plan",
  };
}

function buildItinerary(nights: number, items: TripItem[]): Trip["itinerary"] {
  const stay = items.find((i) => i.category === "accommodation");
  const activity = items.find((i) => i.category === "activity");
  const transfer = items.find((i) => i.category === "transfer");
  const days = nights + 1;
  const activityDay = Math.min(3, Math.max(2, Math.ceil(days / 2)));
  const ideas = ["A slow morning, a long swim and dinner by the water", "Old town wander, local market and a mezze lunch", "Beach day at a quiet cove", "Free day: nothing planned on purpose"];

  return Array.from({ length: days }, (_, i) => {
    const day = i + 1;
    if (day === 1) {
      return {
        day,
        title: "Arrival",
        items: [transfer ? `${transfer.title} from the airport` : "Make your own way from the airport", stay ? `Check in at ${stay.title}` : "Check in", "Sunset drinks nearby"],
      };
    }
    if (day === days) {
      return { day, title: "Departure", items: ["Breakfast and a last swim", transfer ? `${transfer.title} back to the airport` : "Head to the airport"] };
    }
    if (day === activityDay && activity) {
      return { day, title: "On the water", items: [activity.title, activity.summary] };
    }
    return { day, title: day === 2 ? "Settle in" : "Coast at your pace", items: [ideas[(day - 2) % ideas.length]] };
  });
}

/** The exact document that gets fingerprinted when a trip is sealed: trip.md with receipts, without the proof section. */
export const sealSource = (trip: Trip) => toTripMarkdown({ ...trip, proof: undefined }, { includeReceipts: true });

export function toTripMarkdown(trip: Trip, opts: { includeReceipts: boolean }): string {
  const front = {
    schema: trip.schema,
    id: trip.id,
    status: trip.status,
    created_at: trip.createdAt,
    currency: "EUR",
    nights: trip.nights,
    guests: trip.guests,
    travel_budget_eur: trip.budgetMinor / 100,
    estimated_total_eur: trip.totalMinor / 100,
    planner: trip.planner,
    booked: false,
  };

  const lines: string[] = [`# ${trip.title}`, "", `> ${trip.request}`, "", "## Itinerary"];
  for (const d of trip.itinerary) lines.push(`- **Day ${d.day} — ${d.title}:** ${d.items.join("; ")}.`);

  lines.push("", "## Offers", "Sample travel service offers from fictional providers. No real reservation has been made.", "");
  lines.push("| Service | Provider | Agent ID | Price | Source |", "|---|---|---|---|---|");
  for (const i of trip.items) {
    lines.push(`| ${i.title} | ${i.agentName} | ${i.agentId ?? "sample"} | ${formatEur(i.totalMinor)} | ${i.priceSource === "paid-quote" ? `paid quote ${i.quoteId}` : "indicative"} |`);
  }
  lines.push("", `**Estimated total:** ${formatEur(trip.totalMinor)} of ${formatEur(trip.budgetMinor)} travel budget.`);

  lines.push("", "## Digital service transactions");
  if (!opts.includeReceipts) lines.push("Omitted from this export.");
  else if (trip.payments.length === 0) lines.push("None. This plan used indicative prices only.");
  else {
    lines.push("Testnet API fees (separate from the travel budget), verified on Monad Testnet:", "");
    for (const p of trip.payments) lines.push(`- ${p.provider}: ${formatUsdc(p.amountAtomic)} · block ${p.blockNumber} · [${p.txHash.slice(0, 10)}…](${explorer.tx(p.txHash)})`);
  }

  if (trip.proof && opts.includeReceipts) {
    const p = trip.proof;
    lines.push(
      "",
      "## Proof",
      "Sealed on Monad Testnet by the TripProof contract. Ratings are public in the ERC-8004 Reputation Registry.",
      "",
      `- Fingerprint: \`${p.tripHash}\` (keccak256 of this file without this section)`,
      `- Ratings: ${p.ratings.map((r) => `${r.agentName} ${r.stars}/5`).join(" · ")}`,
      p.txHash ? `- Transaction: block ${p.blockNumber} · [${p.txHash.slice(0, 10)}…](${explorer.tx(p.txHash)})` : `- Contract: [${p.contract}](${explorer.address(p.contract)})`,
    );
  }
  return serializeFrontMatter(front, lines.join("\n"));
}
