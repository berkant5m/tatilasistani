import { NextResponse, type NextRequest } from "next/server";
import { discoverAgents } from "@/lib/discovery/discover";
import { categorySchema } from "@/lib/providers/schemas";

/** Registry-backed agent catalog with provenance and status. */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("category");
  const category = raw ? categorySchema.safeParse(raw) : null;
  if (category && !category.success) return NextResponse.json({ error: "invalid_category" }, { status: 400 });
  const fresh = req.nextUrl.searchParams.get("fresh") === "1";
  const result = await discoverAgents({ category: category?.data, fresh });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
