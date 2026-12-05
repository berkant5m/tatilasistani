import { connection } from "next/server";
import { serverConfig } from "@/lib/config/server";
import { buildManifest } from "@/lib/providers/documents";
import { PUBLIC_CACHE, resolveProvider, type SlugContext } from "@/lib/providers/http";

/** Public `travel.md` provider manifest. */
export async function GET(_req: Request, ctx: SlugContext) {
  await connection();
  const provider = await resolveProvider(ctx);
  if (provider instanceof Response) return provider;
  const { appUrl, agentIds } = serverConfig();
  return new Response(buildManifest(provider, appUrl, agentIds[provider.slug]), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", ...PUBLIC_CACHE },
  });
}
