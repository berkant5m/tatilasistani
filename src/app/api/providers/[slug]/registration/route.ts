import { connection, NextResponse } from "next/server";
import { serverConfig } from "@/lib/config/server";
import { buildRegistration } from "@/lib/providers/documents";
import { PUBLIC_CACHE, resolveProvider, type SlugContext } from "@/lib/providers/http";

/** ERC-8004 agent registration file; this URL is the agentURI stored on-chain. */
export async function GET(_req: Request, ctx: SlugContext) {
  await connection();
  const provider = await resolveProvider(ctx);
  if (provider instanceof Response) return provider;
  const { appUrl, agentIds } = serverConfig();
  return NextResponse.json(buildRegistration(provider, appUrl, agentIds[provider.slug]), { headers: PUBLIC_CACHE });
}
