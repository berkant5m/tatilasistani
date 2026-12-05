/**
 * Fictional demo providers. Their offers are explicitly labeled sample data;
 * they do not represent real businesses, inventory or prices.
 */
import type { Category, Offer } from "./schemas";

export interface DemoProvider {
  slug: string;
  name: string;
  category: Category;
  tagline: string;
  description: string;
  offers: Offer[];
}

const sample = <T extends Omit<Offer, "sample" | "currency">>(o: T): Offer => ({ ...o, currency: "EUR", sample: true });

export const DEMO_PROVIDERS: readonly DemoProvider[] = [
  {
    slug: "azure-bay-hotels",
    name: "Azure Bay Hotels",
    category: "accommodation",
    tagline: "Beachfront hotels and resorts on the Turkish Riviera",
    description:
      "A fictional accommodation agent built for the tatilasistanı demo. It lists sample hotel rooms and returns paid, firm-format sample quotes. No real inventory.",
    offers: [
      sample({
        id: "sea-view-deluxe",
        title: "Sea View Deluxe Room",
        summary: "Five-star beachfront room with a balcony, breakfast for two and spa access.",
        priceMinor: 18_500,
        unit: "per_night",
        capacity: 3,
        tags: ["sea-view", "breakfast", "quiet"],
      }),
      sample({
        id: "family-suite",
        title: "Family Suite",
        summary: "Two-room suite with pool access, a kids club and all-inclusive dining.",
        priceMinor: 23_500,
        unit: "per_night",
        capacity: 5,
        tags: ["all-inclusive", "pool", "family"],
      }),
      sample({
        id: "old-town-boutique",
        title: "Old Town Boutique Hotel",
        summary: "Restored stone house in the old town. Walkable and lively, ten minutes from the beach.",
        priceMinor: 12_000,
        unit: "per_night",
        capacity: 2,
        tags: ["boutique", "walkable"],
      }),
    ],
  },
  {
    slug: "bluewater-boat",
    name: "Bluewater Boat Tours",
    category: "activity",
    tagline: "Day cruises and private charters between hidden coves",
    description:
      "A fictional activity agent built for the tatilasistanı demo. It lists sample boat tours and returns paid sample quotes. No real departures.",
    offers: [
      sample({
        id: "private-sunset",
        title: "Private sunset cruise",
        summary: "Four hours on a gulet with a skipper, swim stops and a sunset dinner on board.",
        priceMinor: 26_000,
        unit: "per_group",
        capacity: 8,
        tags: ["private", "sunset", "dinner", "boat-tours"],
      }),
      sample({
        id: "cove-day-trip",
        title: "Cove-hopping day trip",
        summary: "Shared boat, five swim stops and a fresh lunch. Departs at 10:00.",
        priceMinor: 4_500,
        unit: "per_person",
        capacity: 30,
        tags: ["shared", "swimming", "lunch", "boat-tours"],
      }),
    ],
  },
  {
    slug: "coastal-transfers",
    name: "Coastal Transfers",
    category: "transfer",
    tagline: "Airport transfers, timed to your flight",
    description:
      "A fictional transfer agent built for the tatilasistanı demo. It lists sample airport transfers and returns paid sample quotes. No real vehicles.",
    offers: [
      sample({
        id: "private-return",
        title: "Private return transfer",
        summary: "Airport to your hotel and back in a private air-conditioned car. Flight tracking included.",
        priceMinor: 9_000,
        unit: "per_trip",
        capacity: 4,
        tags: ["private-transfer", "return", "flight-tracking"],
      }),
      sample({
        id: "shared-shuttle",
        title: "Shared shuttle, return",
        summary: "Scheduled shared shuttle with up to three stops.",
        priceMinor: 1_800,
        unit: "per_person",
        capacity: 14,
        tags: ["shared", "budget"],
      }),
    ],
  },
] as const;

export function getDemoProvider(slug: string): DemoProvider | undefined {
  return DEMO_PROVIDERS.find((p) => p.slug === slug);
}

/** The price charged via x402 for a premium firm quote (sample data). */
export const QUOTE_PRICE_USD = "0.01";
export const QUOTE_PRICE_ATOMIC = 10_000n;
