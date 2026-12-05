import "server-only";
import { z } from "zod";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import { DEFAULT_MONAD_RPC_URL, DEFAULT_X402_FACILITATOR_URL } from "@/lib/monad/constants";

/**
 * Server configuration, validated per feature. Preview mode needs no secrets;
 * live features report exactly which values are missing instead of failing late.
 */

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const schema = z.object({
  NEXT_PUBLIC_APP_URL: optionalString,
  VERCEL_PROJECT_PRODUCTION_URL: optionalString,
  VERCEL_URL: optionalString,
  MONAD_RPC_URL: optionalString,
  X402_FACILITATOR_URL: optionalString,
  AGENT_IDS: optionalString,
  PROVIDER_PAY_TO_ADDRESS: optionalString,
  BUYER_PRIVATE_KEY: optionalString,
  SESSION_SECRET: optionalString,
  OPERATOR_SECRET: optionalString,
  UPSTASH_REDIS_REST_URL: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  PUBLIC_LIVE_PAYMENTS: optionalString,
  AGENT_METADATA_ORIGIN: optionalString,
  TRIP_PROOF_ADDRESS: optionalString,
  DEMO_ACCESS_CODE: optionalString,
});

export type ProviderAgentIds = Readonly<Record<string, bigint>>;

/** Parses `slug:id,slug:id`. Agent ID 0 is valid in ERC-8004. */
export function parseAgentIds(raw: string | undefined): ProviderAgentIds {
  if (!raw) return {};
  const entries = raw.split(",").map((pair) => {
    const [slug, id] = pair.split(":").map((s) => s.trim());
    if (!slug || !/^[a-z0-9-]+$/.test(slug) || !id || !/^\d+$/.test(id)) {
      throw new Error(`AGENT_IDS entry is malformed: "${pair}"`);
    }
    return [slug, BigInt(id)] as const;
  });
  return Object.freeze(Object.fromEntries(entries));
}

function resolveAppUrl(env: z.infer<typeof schema>): string {
  const raw =
    env.NEXT_PUBLIC_APP_URL ??
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined) ??
    (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : undefined) ??
    "http://localhost:3000";
  const url = new URL(raw);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !local) throw new Error("App URL must use HTTPS outside localhost");
  return url.origin;
}

function loadConfig() {
  const env = schema.parse(process.env);

  const payTo =
    env.PROVIDER_PAY_TO_ADDRESS && isAddress(env.PROVIDER_PAY_TO_ADDRESS)
      ? getAddress(env.PROVIDER_PAY_TO_ADDRESS)
      : undefined;
  const buyerKey =
    env.BUYER_PRIVATE_KEY && /^0x[0-9a-fA-F]{64}$/.test(env.BUYER_PRIVATE_KEY)
      ? (env.BUYER_PRIVATE_KEY as Hex)
      : undefined;

  const tripProof =
    env.TRIP_PROOF_ADDRESS && isAddress(env.TRIP_PROOF_ADDRESS) ? getAddress(env.TRIP_PROOF_ADDRESS) : undefined;

  const appUrl = resolveAppUrl(env);
  return Object.freeze({
    appUrl,
    /** Origin that hosts the registered agentURIs/manifests (the production deployment). */
    agentMetadataOrigin: env.AGENT_METADATA_ORIGIN ? new URL(env.AGENT_METADATA_ORIGIN).origin : appUrl,
    rpcUrl: env.MONAD_RPC_URL ?? DEFAULT_MONAD_RPC_URL,
    facilitatorUrl: env.X402_FACILITATOR_URL ?? DEFAULT_X402_FACILITATOR_URL,
    agentIds: parseAgentIds(env.AGENT_IDS),
    payTo: payTo as Address | undefined,
    buyerKey,
    /** Deployed TripProof contract (seals trips and writes ERC-8004 ratings). */
    tripProof: tripProof as Address | undefined,
    sessionSecret: env.SESSION_SECRET,
    operatorSecret: env.OPERATOR_SECRET,
    /** Public demo code shown in Settings: unlocks rate-limited live runs for visitors. */
    demoCode: env.DEMO_ACCESS_CODE && env.DEMO_ACCESS_CODE.length >= 6 ? env.DEMO_ACCESS_CODE : undefined,
    redis:
      env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
        ? { url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }
        : undefined,
    /** Public visitors may trigger capped live payments only with durable state. */
    publicLivePayments: env.PUBLIC_LIVE_PAYMENTS === "true",
  });
}

export type ServerConfig = ReturnType<typeof loadConfig>;

let cached: ServerConfig | undefined;
export function serverConfig(): ServerConfig {
  cached ??= loadConfig();
  return cached;
}

/** Lists what is missing for each live capability — rendered on the settings page. */
export function liveReadiness(config = serverConfig()) {
  const discovery = Object.keys(config.agentIds).length > 0;
  const paidEndpoint = Boolean(config.payTo);
  const buyer = Boolean(config.buyerKey);
  const sessions = Boolean(config.sessionSecret);
  return {
    discovery,
    paidEndpoint,
    buyer,
    sessions,
    durableStore: Boolean(config.redis),
    tripProof: Boolean(config.tripProof) && buyer,
    payments: discovery && paidEndpoint && buyer && sessions,
  };
}
