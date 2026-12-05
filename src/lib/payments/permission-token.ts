import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverConfig } from "@/lib/config/server";
import type { SpendPermission } from "./types";

/**
 * Serverless functions do not share memory, so an approval made by one
 * instance must be provable to another. The approved permission is signed with
 * SESSION_SECRET and handed to the browser; the payments route accepts it only
 * if the signature, session and expiry all check out.
 */
const sign = (payload: string, secret: string) => createHmac("sha256", `permission:${secret}`).update(payload).digest("base64url");

export function signPermission(permission: SpendPermission): string {
  const secret = serverConfig().sessionSecret;
  if (!secret) throw new Error("SESSION_SECRET is required");
  const payload = Buffer.from(JSON.stringify(permission)).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyPermission(token: string, sessionId: string, now: number): SpendPermission | null {
  const secret = serverConfig().sessionSecret;
  const [payload, mac] = token.split(".");
  if (!secret || !payload || !mac) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as SpendPermission;
    if (p.sessionId !== sessionId || p.expiresAt <= now || p.revokedAt) return null;
    // A fresh copy starts from the signed budget; spends are tracked by the store from here.
    return { ...p, spentAtomic: "0", reservedAtomic: "0" };
  } catch {
    return null;
  }
}
