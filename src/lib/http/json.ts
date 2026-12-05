import { NextResponse } from "next/server";

export const noStore = { "Cache-Control": "no-store" } as const;

export const jsonError = (status: number, code: string, message: string) =>
  NextResponse.json({ error: code, message }, { status, headers: noStore });

export async function readJson(req: Request, maxBytes = 16 * 1024): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("Payload too large");
  return JSON.parse(text);
}
