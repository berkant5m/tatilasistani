/**
 * Traveler memory — schema tatilasistani/traveler@0.1. The typed profile is the
 * canonical record; `traveler.md` is a validated import/export representation.
 * Holds preferences only: no names, emails, dates or booking codes.
 */
import { z } from "zod";
import { parseFrontMatter, serializeFrontMatter } from "@/lib/markdown/frontmatter";

const tag = z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/, "Use lowercase words joined by hyphens");

export const TRAVEL_STYLES = ["relaxed", "balanced", "active"] as const;
export const PACES = ["slow", "moderate", "packed"] as const;

export const travelerProfileSchema = z
  .object({
    schema: z.literal("tatilasistani/traveler@0.1"),
    currency: z.literal("EUR"),
    travel_style: z.enum(TRAVEL_STYLES),
    pace: z.enum(PACES),
    budget_range: z
      .object({ min: z.number().int().min(0).max(100_000), max: z.number().int().min(1).max(100_000) })
      .strict()
      .refine((b) => b.min <= b.max, "Minimum must not exceed maximum"),
    travelers: z.number().int().min(1).max(8),
    interests: z.array(tag).max(12),
    accommodation: z.array(tag).max(8),
    transport: z.array(tag).max(8),
    food: z.array(tag).max(8),
    notes: z.string().max(1200),
  })
  .strict();

export type TravelerProfile = z.infer<typeof travelerProfileSchema>;

export const DEFAULT_PROFILE: TravelerProfile = {
  schema: "tatilasistani/traveler@0.1",
  currency: "EUR",
  travel_style: "relaxed",
  pace: "slow",
  budget_range: { min: 800, max: 1500 },
  travelers: 2,
  interests: ["coastal-travel", "boat-tours", "local-food", "sunset"],
  accommodation: ["sea-view", "breakfast", "quiet"],
  transport: ["private-transfer"],
  food: ["seafood", "mezze"],
  notes: "I prefer quiet beachfront hotels with a sea view and a flexible pace. Evenings by the water matter more than nightlife.",
};

export function toTravelerMarkdown(profile: TravelerProfile): string {
  const { notes, ...data } = travelerProfileSchema.parse(profile);
  return serializeFrontMatter(data, `# Travel preferences\n\n${notes}`);
}

export function fromTravelerMarkdown(source: string): TravelerProfile {
  const { data, body } = parseFrontMatter(source);
  const notes = body.replace(/^#\s+Travel preferences\s*/i, "").trim();
  return travelerProfileSchema.parse({ ...(data as object), notes });
}
