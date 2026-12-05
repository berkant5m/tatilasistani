/**
 * Deterministic offer selection: evaluates every combination (one offer per
 * requested category), keeps those that fit capacity and the travel budget, and
 * picks the best preference match — cheapest total breaks ties.
 */
import { indicativeTotal } from "@/lib/providers/pricing";
import type { Category, Offer } from "@/lib/providers/schemas";
import type { TripIntent } from "./intent";

export interface Candidate {
  agentSlug: string;
  category: Category;
  offer: Offer;
}

export interface Selection {
  picks: Array<Candidate & { totalMinor: number }>;
  totalMinor: number;
  withinBudget: boolean;
}

export function selectOffers(intent: TripIntent, candidates: Candidate[]): Selection | null {
  const groups = intent.categories
    .map((category) => candidates.filter((c) => c.category === category && c.offer.capacity >= intent.guests))
    .filter((g) => g.length > 0);
  if (groups.length === 0) return null;

  const priced = groups.map((g) => g.map((c) => ({ ...c, totalMinor: indicativeTotal(c.offer, intent.nights, intent.guests) })));
  const prefs = new Set(intent.preferences);

  let best: { picks: Selection["picks"]; score: number; total: number } | null = null;
  for (const combo of cartesian(priced)) {
    const total = combo.reduce((sum, c) => sum + c.totalMinor, 0);
    const score = combo.reduce((sum, c) => sum + c.offer.tags.filter((t) => prefs.has(t)).length, 0);
    const fits = total <= intent.budgetMinor;
    const better =
      !best ||
      (fits && best.total > intent.budgetMinor) ||
      (fits === best.total <= intent.budgetMinor &&
        (fits ? score > best.score || (score === best.score && total < best.total) : total < best.total));
    if (better) best = { picks: combo, score, total };
  }
  return best && { picks: best.picks, totalMinor: best.total, withinBudget: best.total <= intent.budgetMinor };
}

function* cartesian<T>(groups: T[][], prefix: T[] = []): Generator<T[]> {
  if (prefix.length === groups.length) {
    yield prefix;
    return;
  }
  for (const item of groups[prefix.length]) yield* cartesian(groups, [...prefix, item]);
}
