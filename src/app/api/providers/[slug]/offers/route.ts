import { connection, NextResponse } from "next/server";
import { PUBLIC_CACHE, resolveProvider, type SlugContext } from "@/lib/providers/http";
import type { OffersResponse } from "@/lib/providers/schemas";

/** Free action `list_offers`: sample offers with indicative prices. */
export async function GET(_req: Request, ctx: SlugContext) {
  await connection();
  const provider = await resolveProvider(ctx);
  if (provider instanceof Response) return provider;
  const body: OffersResponse = {
    provider: provider.slug,
    sample: true,
    offers: provider.offers,
    generatedAt: new Date().toISOString(),
  };
  return NextResponse.json(body, { headers: PUBLIC_CACHE });
}
