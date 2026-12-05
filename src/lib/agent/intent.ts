/**
 * Scripted planner: deterministic extraction of a trip intent from a request
 * plus the traveler's memory. This is the clearly labeled fallback used when no
 * model key is configured; an LLM planner produces the same TripIntent shape.
 */
import { z } from "zod";
import type { TravelerProfile } from "@/lib/memory/traveler";
import { CATEGORIES, type Category } from "@/lib/providers/schemas";

export const tripIntentSchema = z.object({
  nights: z.number().int().min(1).max(21),
  guests: z.number().int().min(1).max(8),
  budgetMinor: z.number().int().positive(),
  categories: z.array(z.enum(CATEGORIES)).min(1),
  preferences: z.array(z.string()),
  destination: z.string(),
});
export type TripIntent = z.infer<typeof tripIntentSchema>;

const WORD_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fourteen: 14, a: 1, couple: 2,
};

const toNumber = (token: string) => WORD_NUMBERS[token.toLowerCase()] ?? Number.parseInt(token, 10);
const NUM = "(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen)";

const CATEGORY_KEYWORDS: Record<Category, RegExp> = {
  accommodation: /\b(villa|hotel|stay|apartment|loft|room|accommodation|pool)\b/i,
  activity: /\b(boat|cruise|tour|activity|activities|excursion|sail|gulet|cove)\b/i,
  transfer: /\b(transfer|transfers|airport|shuttle|pick-?up|taxi|ride)\b/i,
};

const PREFERENCE_KEYWORDS: Array<[RegExp, string]> = [
  [/breakfast/i, "breakfast"],
  [/all[- ]inclusive/i, "all-inclusive"],
  [/sea ?view/i, "sea-view"],
  [/quiet|calm|peaceful/i, "quiet"],
  [/sunset/i, "sunset"],
  [/private (boat|tour|cruise|charter)/i, "private"],
  [/private transfer|private car/i, "private-transfer"],
  [/family|kids/i, "family"],
  [/budget|cheap|affordable/i, "budget"],
];

export function parseIntent(request: string, profile: TravelerProfile): TripIntent {
  const text = request.slice(0, 600);

  const nightsMatch = new RegExp(`${NUM}[-\\s]nights?`, "i").exec(text) ?? new RegExp(`${NUM}[-\\s]days?`, "i").exec(text);
  const nights = clamp(nightsMatch ? toNumber(nightsMatch[1]) - (/day/i.test(nightsMatch[0]) ? 1 : 0) : 5, 1, 21);

  const guestsMatch =
    new RegExp(`for\\s+(?:a\\s+)?${NUM}(?:\\s+(?:people|guests|adults|of us|travellers|travelers))?\\b`, "i").exec(text) ??
    new RegExp(`${NUM}\\s+(?:people|guests|adults|travellers|travelers)`, "i").exec(text);
  const guests = clamp(guestsMatch ? toNumber(guestsMatch[1]) : profile.travelers, 1, 8);

  const budgetMatch = /(?:€|eur\s*)\s?(\d{1,3}(?:[,.\s]\d{3})*|\d+)|(\d{1,3}(?:[,.\s]\d{3})*|\d+)\s?(?:€|eur|euros?)/i.exec(text);
  const budgetEur = budgetMatch ? Number((budgetMatch[1] ?? budgetMatch[2]).replace(/[,.\s]/g, "")) : profile.budget_range.max;

  const categories = CATEGORIES.filter((c) => CATEGORY_KEYWORDS[c].test(text));
  const preferences = [
    ...new Set([...PREFERENCE_KEYWORDS.filter(([re]) => re.test(text)).map(([, tag]) => tag), ...profile.accommodation, ...profile.interests, ...profile.transport]),
  ];

  const destination = /\b(?:antalya|bodrum|fethiye|marmaris|istanbul|cappadocia)\b|(?:mediterranean|aegean|turquoise) coast|mediterranean|aegean|riviera/i.exec(text)?.[0] ?? "Antalya";

  return tripIntentSchema.parse({
    nights,
    guests,
    budgetMinor: clamp(budgetEur, 50, 100_000) * 100,
    categories: categories.length ? categories : [...CATEGORIES],
    preferences,
    destination: titleCase(destination),
  });
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));
const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
