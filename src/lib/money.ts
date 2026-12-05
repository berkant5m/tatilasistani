/**
 * Integer money helpers. Token amounts are always handled as bigint atomic
 * units; never as floating point.
 */
import { TEST_USDC_DECIMALS } from "@/lib/monad/constants";

const ATOMIC_PATTERN = /^\d{1,30}$/;

/** Parses a decimal-string atomic amount (as sent by x402). Throws on anything else. */
export function parseAtomic(value: string): bigint {
  if (!ATOMIC_PATTERN.test(value)) throw new Error(`Invalid atomic amount: ${value}`);
  return BigInt(value);
}

/** Formats atomic units of a token with `decimals` into a trimmed decimal string. */
export function formatUnitsTrimmed(atomic: bigint, decimals = TEST_USDC_DECIMALS): string {
  const negative = atomic < 0n;
  const abs = negative ? -atomic : atomic;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

export const formatUsdc = (atomic: bigint | string) =>
  `${formatUnitsTrimmed(typeof atomic === "string" ? parseAtomic(atomic) : atomic)} USDC`;

/** Travel prices are stored in minor units (cents) to keep sums exact. */
export function formatEur(minor: number, opts: { cents?: boolean } = {}): string {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  }).format(minor / 100);
}
