/**
 * Generates disposable Monad Testnet keys into .env.local (never printed).
 * Idempotent: existing values are kept. Prints public addresses only.
 *
 *   npx tsx scripts/generate-wallets.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const FILE = ".env.local";
const current = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
const has = (key: string) => new RegExp(`^${key}=.+`, "m").test(current);

const additions: string[] = [];
const ensure = (key: string, value: () => string) => {
  if (!has(key)) additions.push(`${key}=${value()}`);
};

ensure("PROVIDER_PRIVATE_KEY", () => generatePrivateKey());
ensure("BUYER_PRIVATE_KEY", () => generatePrivateKey());
ensure("SESSION_SECRET", () => randomBytes(32).toString("hex"));
ensure("OPERATOR_SECRET", () => randomBytes(9).toString("base64url"));

// Public payTo address derived from the provider key (server never needs the key itself).
const providerKey = (current.match(/^PROVIDER_PRIVATE_KEY=(.+)$/m)?.[1] ??
  additions.find((l) => l.startsWith("PROVIDER_PRIVATE_KEY="))?.split("=")[1]) as `0x${string}`;
ensure("PROVIDER_PAY_TO_ADDRESS", () => privateKeyToAccount(providerKey).address);

const next = current.trimEnd() + (current ? "\n" : "") + additions.join("\n") + "\n";
if (additions.length) writeFileSync(FILE, next, { mode: 0o600 });

const read = (key: string) => next.match(new RegExp(`^${key}=(.+)$`, "m"))?.[1] as `0x${string}`;
console.log("Provider (registry owner + x402 payTo):", privateKeyToAccount(read("PROVIDER_PRIVATE_KEY")).address);
console.log("Buyer agent (pays with test USDC):     ", privateKeyToAccount(read("BUYER_PRIVATE_KEY")).address);
console.log(additions.length ? `Added ${additions.length} value(s) to ${FILE}.` : "No changes.");
