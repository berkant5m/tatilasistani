"use client";

import { useState } from "react";
import { KeyRound } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";

/** Operator access for live payments. The secret is sent once in a POST body and exchanged for an httpOnly session. */
export function OperatorUnlock({ onUnlocked, compact }: { onUnlocked: () => void; compact?: boolean }) {
  const [secret, setSecret] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/operator", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret }) });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) throw new Error(data.message ?? "Unlock failed");
      setSecret("");
      onUnlocked();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className={compact ? "flex flex-col gap-2 sm:flex-row" : "flex flex-col gap-3"}>
      <label className="sr-only" htmlFor="operator-secret">Operator access code</label>
      <div className="relative flex-1">
        <KeyRound className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="operator-secret"
          type="password"
          autoComplete="off"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="Operator access code"
          className="h-11 w-full rounded-full border border-line bg-paper pl-10 pr-4 text-[14px] outline-none transition-colors placeholder:text-muted focus:border-ink"
        />
      </div>
      <Button type="submit" variant="primary" loading={pending} disabled={secret.length < 6}>
        Unlock live mode
      </Button>
      {error && <p role="alert" className="text-[13px] text-danger sm:basis-full">{error}</p>}
    </form>
  );
}
