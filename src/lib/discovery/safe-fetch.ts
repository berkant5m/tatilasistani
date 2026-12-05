import "server-only";
import { serverConfig } from "@/lib/config/server";

/**
 * Fetches only from allowlisted origins (this deployment), never follows
 * redirects, enforces a timeout and a response size cap. Protects against SSRF
 * via on-chain URIs or provider manifests that point elsewhere.
 */
const MAX_BYTES = 64 * 1024;

export class UntrustedOriginError extends Error {}

export function trustedOrigins(): Set<string> {
  const { appUrl, agentMetadataOrigin } = serverConfig();
  return new Set([appUrl, agentMetadataOrigin]);
}

export function assertTrusted(url: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new UntrustedOriginError(`Invalid URL: ${url}`);
  }
  if (!trustedOrigins().has(parsed.origin)) throw new UntrustedOriginError(`Origin not allowlisted: ${parsed.origin}`);
  return parsed;
}

export async function safeFetch(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const target = assertTrusted(url);
  return fetch(target, {
    ...init,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(init.timeoutMs ?? 6_000),
  });
}

export async function readLimitedText(res: Response): Promise<string> {
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) throw new Error("Response too large");
  const text = await res.text();
  if (text.length > MAX_BYTES) throw new Error("Response too large");
  return text;
}

export async function fetchJson(url: string): Promise<unknown> {
  const res = await safeFetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).pathname}`);
  return JSON.parse(await readLimitedText(res));
}
