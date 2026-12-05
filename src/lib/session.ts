import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { serverConfig } from "@/lib/config/server";

/**
 * Anonymous signed session (HMAC-SHA256, httpOnly). Binds spending permissions
 * to one browser. `operator` is set only after the operator secret is verified.
 */
export interface Session {
  id: string;
  operator: boolean;
  issuedAt: number;
}

const COOKIE = "ta_session";
const MAX_AGE_S = 60 * 60 * 12;

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

function encode(session: Session, secret: string): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

function decode(token: string | undefined, secret: string): Session | null {
  if (!token) return null;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString()) as Session;
    if (typeof s.id !== "string" || Date.now() - s.issuedAt > MAX_AGE_S * 1000) return null;
    return { id: s.id, operator: s.operator === true, issuedAt: s.issuedAt };
  } catch {
    return null;
  }
}

async function write(session: Session, secret: string) {
  (await cookies()).set(COOKIE, encode(session, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

/** Reads the session without creating one. Returns null when sessions are not configured. */
export async function readSession(): Promise<Session | null> {
  const { sessionSecret } = serverConfig();
  if (!sessionSecret) return null;
  return decode((await cookies()).get(COOKIE)?.value, sessionSecret);
}

/** Route-handler only: returns the current session, creating it if needed. */
export async function ensureSession(): Promise<Session | null> {
  const { sessionSecret } = serverConfig();
  if (!sessionSecret) return null;
  const existing = await readSession();
  if (existing) return existing;
  const session: Session = { id: randomUUID(), operator: false, issuedAt: Date.now() };
  await write(session, sessionSecret);
  return session;
}

/** Verifies the operator secret in constant time and upgrades the session. */
export async function unlockOperator(secretAttempt: string): Promise<boolean> {
  const { sessionSecret, operatorSecret } = serverConfig();
  if (!sessionSecret || !operatorSecret) return false;
  const a = Buffer.from(sign(secretAttempt, sessionSecret));
  const b = Buffer.from(sign(operatorSecret, sessionSecret));
  if (!timingSafeEqual(a, b)) return false;
  const current = (await readSession()) ?? { id: randomUUID(), operator: false, issuedAt: Date.now() };
  await write({ ...current, operator: true, issuedAt: Date.now() }, sessionSecret);
  return true;
}

export async function lockOperator(): Promise<void> {
  const { sessionSecret } = serverConfig();
  const current = await readSession();
  if (sessionSecret && current) await write({ ...current, operator: false }, sessionSecret);
}
