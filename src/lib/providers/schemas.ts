/**
 * Wire schemas for provider data. Everything a provider returns is untrusted
 * input and is validated with these before the agent uses it.
 */
import { z } from "zod";

export const CATEGORIES = ["accommodation", "activity", "transfer"] as const;
export const categorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof categorySchema>;

export const CAPABILITIES = ["list_offers", "get_quote"] as const;
export const capabilitySchema = z.enum(CAPABILITIES);

const slugSchema = z.string().regex(/^[a-z0-9-]{3,48}$/);

/** Price unit of an offer; quotes multiply by nights/guests accordingly. */
export const priceUnitSchema = z.enum(["per_night", "per_person", "per_group", "per_trip"]);
export type PriceUnit = z.infer<typeof priceUnitSchema>;

export const offerSchema = z
  .object({
    id: slugSchema,
    title: z.string().min(1).max(80),
    summary: z.string().max(200),
    priceMinor: z.number().int().positive().max(10_000_000),
    currency: z.literal("EUR"),
    unit: priceUnitSchema,
    capacity: z.number().int().min(1).max(60),
    tags: z.array(z.string().max(32)).max(8),
    sample: z.literal(true),
  })
  .strict();
export type Offer = z.infer<typeof offerSchema>;

export const offersResponseSchema = z
  .object({
    provider: slugSchema,
    sample: z.literal(true),
    offers: z.array(offerSchema).max(20),
    generatedAt: z.iso.datetime(),
  })
  .strict();
export type OffersResponse = z.infer<typeof offersResponseSchema>;

export const quoteParamsSchema = z.object({
  offer: slugSchema,
  nights: z.coerce.number().int().min(1).max(21),
  guests: z.coerce.number().int().min(1).max(8),
});
export type QuoteParams = z.infer<typeof quoteParamsSchema>;

export const quoteSchema = z
  .object({
    quoteId: z.string().regex(/^q_[a-z0-9]{12,40}$/),
    provider: slugSchema,
    offerId: slugSchema,
    title: z.string().max(80),
    nights: z.number().int(),
    guests: z.number().int(),
    totalMinor: z.number().int().positive().max(100_000_000),
    currency: z.literal("EUR"),
    breakdown: z.array(z.object({ label: z.string().max(80), amountMinor: z.number().int() }).strict()).max(8),
    availability: z.enum(["available", "limited"]),
    validUntil: z.iso.datetime(),
    issuedAt: z.iso.datetime(),
    sample: z.literal(true),
    terms: z.string().max(240),
  })
  .strict();
export type Quote = z.infer<typeof quoteSchema>;

/** Front matter of the public `travel.md` provider manifest (schema tatilasistani/provider@0.1). */
export const providerManifestSchema = z
  .object({
    schema: z.literal("tatilasistani/provider@0.1"),
    provider_slug: slugSchema,
    name: z.string().min(1).max(80),
    category: categorySchema,
    demo: z.literal(true),
    capabilities: z.array(capabilitySchema).min(1),
    endpoints: z
      .object({
        offers: z.url({ protocol: /^https?$/ }),
        quote: z.url({ protocol: /^https?$/ }),
      })
      .strict(),
    payment: z
      .object({
        protocol: z.literal("x402"),
        network: z.literal("eip155:10143"),
        asset: z.literal("test-usdc"),
        price: z.string().regex(/^\d+(\.\d{1,6})?$/),
        applies_to: z.literal("get_quote"),
      })
      .strict(),
    sample_data: z.literal(true),
    registration: z
      .object({ agent_registry: z.string(), agent_id: z.string().regex(/^\d+$/) })
      .strict()
      .nullable(),
    updated_at: z.iso.datetime(),
  })
  .strict();
export type ProviderManifest = z.infer<typeof providerManifestSchema>;

/** The subset of the ERC-8004 registration file the agent relies on. Unknown fields are allowed. */
export const registrationFileSchema = z.object({
  type: z.literal("https://eips.ethereum.org/EIPS/eip-8004#registration-v1"),
  name: z.string().min(1).max(120),
  description: z.string().max(1000),
  image: z.string().optional(),
  services: z
    .array(z.object({ name: z.string().max(64), endpoint: z.string().max(512), version: z.string().optional() }))
    .max(16),
  x402Support: z.boolean().optional(),
  active: z.boolean().optional(),
  registrations: z.array(z.object({ agentId: z.number().int().nonnegative(), agentRegistry: z.string() })).optional(),
});
export type RegistrationFile = z.infer<typeof registrationFileSchema>;
