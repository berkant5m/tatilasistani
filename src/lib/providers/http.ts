import "server-only";
import { NextResponse } from "next/server";
import { getDemoProvider, type DemoProvider } from "./catalog";

export type SlugContext = { params: Promise<{ slug: string }> };

/** Resolves a provider from the route params or returns a 404 response. */
export async function resolveProvider(ctx: SlugContext): Promise<DemoProvider | NextResponse> {
  const { slug } = await ctx.params;
  return getDemoProvider(slug) ?? NextResponse.json({ error: "unknown_provider" }, { status: 404 });
}

export const PUBLIC_CACHE = { "Cache-Control": "public, max-age=60, s-maxage=300" } as const;
