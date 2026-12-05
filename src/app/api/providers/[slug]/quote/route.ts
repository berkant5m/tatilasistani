import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { withX402 } from "@x402/next";
import { getDemoProvider } from "@/lib/providers/catalog";
import { priceOffer } from "@/lib/providers/pricing";
import { quoteParamsSchema, type Quote } from "@/lib/providers/schemas";
import { quoteRouteConfig, resourceServer } from "@/lib/payments/x402-server";

/**
 * Paid action `get_quote`, protected by x402 v2. Unpaid requests receive a real
 * HTTP 402 challenge. `withX402` settles only when this handler returns < 400,
 * so invalid parameters are never charged.
 */
const QUOTE_TTL_MS = 15 * 60 * 1000;

async function handler(req: NextRequest): Promise<NextResponse> {
  const slug = req.nextUrl.pathname.split("/").at(-2) ?? "";
  const provider = getDemoProvider(slug);
  if (!provider) return NextResponse.json({ error: "unknown_provider" }, { status: 404 });

  const parsed = quoteParamsSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "invalid_params" }, { status: 400 });

  const { offer: offerId, nights, guests } = parsed.data;
  const offer = provider.offers.find((o) => o.id === offerId);
  if (!offer) return NextResponse.json({ error: "unknown_offer" }, { status: 404 });
  if (guests > offer.capacity) return NextResponse.json({ error: "over_capacity" }, { status: 422 });

  const { totalMinor, lines } = priceOffer(offer, nights, guests);
  const now = Date.now();
  const quote: Quote = {
    quoteId: `q_${randomBytes(9).toString("hex")}`,
    provider: provider.slug,
    offerId,
    title: offer.title,
    nights,
    guests,
    totalMinor,
    currency: "EUR",
    breakdown: lines,
    availability: offer.capacity - guests <= 1 ? "limited" : "available",
    validUntil: new Date(now + QUOTE_TTL_MS).toISOString(),
    issuedAt: new Date(now).toISOString(),
    sample: true,
    terms: "Sample quote from a fictional provider. Not bookable; no reservation is created.",
  };
  return NextResponse.json(quote, { headers: { "Cache-Control": "no-store" } });
}

let paidHandler: ((req: NextRequest) => Promise<NextResponse>) | undefined;

export async function GET(req: NextRequest) {
  const config = quoteRouteConfig();
  if (!config) {
    return NextResponse.json(
      { error: "paid_endpoint_not_configured", message: "PROVIDER_PAY_TO_ADDRESS is not set." },
      { status: 503 },
    );
  }
  paidHandler ??= withX402(handler, config, resourceServer());
  return paidHandler(req);
}
