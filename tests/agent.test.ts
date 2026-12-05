import { describe, expect, it } from "vitest";
import { parseIntent } from "@/lib/agent/intent";
import { selectOffers } from "@/lib/agent/select";
import { DEFAULT_PROFILE, fromTravelerMarkdown, toTravelerMarkdown } from "@/lib/memory/traveler";
import { DEMO_PROVIDERS } from "@/lib/providers/catalog";

const GOLDEN = "Plan five nights in Antalya for two. Find a sea view hotel, a boat tour and airport transfers. Keep the trip under €1,500.";

describe("parseIntent", () => {
  it("extracts the golden request", () => {
    const i = parseIntent(GOLDEN, DEFAULT_PROFILE);
    expect(i).toMatchObject({ nights: 5, guests: 2, budgetMinor: 150_000, destination: "Antalya" });
    expect(i.categories).toEqual(["accommodation", "activity", "transfer"]);
    expect(i.preferences).toContain("sea-view");
  });
  it("falls back to memory defaults", () => {
    const i = parseIntent("Find me something nice by the sea", DEFAULT_PROFILE);
    expect(i.guests).toBe(DEFAULT_PROFILE.travelers);
    expect(i.budgetMinor).toBe(DEFAULT_PROFILE.budget_range.max * 100);
  });
});

describe("selectOffers", () => {
  const candidates = DEMO_PROVIDERS.flatMap((p) => p.offers.map((offer) => ({ agentSlug: p.slug, category: p.category, offer })));
  it("picks the best preference match within budget", () => {
    const s = selectOffers(parseIntent(GOLDEN, DEFAULT_PROFILE), candidates)!;
    expect(s.withinBudget).toBe(true);
    expect(s.totalMinor).toBeLessThanOrEqual(150_000);
    expect(s.picks.map((p) => p.offer.id)).toEqual(["sea-view-deluxe", "private-sunset", "private-return"]);
  });
  it("returns the cheapest combination when nothing fits", () => {
    const s = selectOffers({ ...parseIntent(GOLDEN, DEFAULT_PROFILE), budgetMinor: 10_000 }, candidates)!;
    expect(s.withinBudget).toBe(false);
  });
});

describe("traveler.md", () => {
  it("round-trips through Markdown", () => {
    expect(fromTravelerMarkdown(toTravelerMarkdown(DEFAULT_PROFILE))).toEqual(DEFAULT_PROFILE);
  });
  it("rejects unexpected fields and wrong schema versions", () => {
    const md = toTravelerMarkdown(DEFAULT_PROFILE);
    expect(() => fromTravelerMarkdown(md.replace("currency: EUR", "currency: EUR\nsecret: x"))).toThrow();
    expect(() => fromTravelerMarkdown(md.replace("traveler@0.1", "traveler@9"))).toThrow();
  });
});

describe("trip proof", () => {
  it("fingerprints trip.md without its proof section", async () => {
    const { buildTrip, sealSource, toTripMarkdown } = await import("@/lib/trip/trip");
    const { tripDocumentHash } = await import("@/lib/trip/proof");
    const trip = buildTrip({ id: "trip_test", request: "Antalya", intent: parseIntent("Five nights in Antalya for two", DEFAULT_PROFILE), selected: [], quotes: {}, now: new Date(0) });
    const sealed = { ...trip, proof: { txHash: `0x${"1".repeat(64)}`, blockNumber: "1", tripHash: tripDocumentHash(sealSource(trip)), contract: `0x${"2".repeat(40)}`, sealedAt: new Date(0).toISOString(), ratings: [] } };
    const exported = toTripMarkdown(sealed, { includeReceipts: true });
    const withoutProof = exported.replace(/\n\n## Proof[\s\S]*?(?=\n*$)/, "");
    expect(exported).toContain("## Proof");
    expect(tripDocumentHash(withoutProof)).toBe(sealed.proof.tripHash);
  });
});
