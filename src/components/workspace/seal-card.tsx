"use client";

import { useState } from "react";
import { MonadMark } from "@/components/brand/monad-logo";
import { ArrowUpRight, Loader2, SealCheck, Star } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { shortHash } from "@/lib/client/ndjson";
import { workspace } from "@/lib/client/local-store";
import { cn } from "@/lib/cn";
import { explorer } from "@/lib/monad/constants";
import { sealSource, type Trip, type TripSeal } from "@/lib/trip/trip";

/**
 * "Digital notary" for a trip: one Monad transaction stores the trip's
 * fingerprint and the traveler's rating for every service agent.
 */
export function SealCard({ trip }: { trip: Trip }) {
  const agents = uniqueAgents(trip);
  const [stars, setStars] = useState<Record<string, number>>(() => Object.fromEntries(agents.map((a) => [a.agentId, 5])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (trip.proof) return <Sealed proof={trip.proof} />;

  async function seal() {
    setBusy(true);
    setError(null);
    try {
      const ratings = agents.map((a) => ({ agentId: a.agentId, stars: stars[a.agentId] ?? 5 }));
      const res = await fetch("/api/trips/seal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, markdown: sealSource(trip), ratings, payments: trip.payments.map((p) => p.txHash) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? "Could not seal this trip.");
      const proof: TripSeal = { ...data, ratings: agents.map((a) => ({ ...a, stars: stars[a.agentId] ?? 5 })) };
      workspace.updateTrip(trip.id, { proof });
      workspace.log({ scope: "onchain", type: "trip.sealed", txHash: proof.txHash ?? undefined, message: proof.blockNumber ? `Trip sealed · block ${proof.blockNumber}` : "Trip sealed", status: "ok" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not seal this trip.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line/80 bg-paper shadow-[0_1px_2px_rgb(16_16_16/0.04),0_18px_40px_-30px_rgb(16_16_16/0.22)]">
      <div className="relative overflow-hidden px-5 pb-4 pt-5">
        <div className="pointer-events-none absolute -right-10 -top-16 size-40 rounded-full bg-violet/25 blur-3xl" aria-hidden />
        <div className="relative flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#836ef9]/10 text-[#6e54ff]">
            <SealCheck className="size-5" weight="bold" aria-hidden />
          </span>
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Seal this trip on Monad</h2>
            <p className="mt-1 text-[13px] leading-[1.55] text-muted">Like a notary stamp. The plan&apos;s fingerprint and your ratings go on a public record that nobody can edit or delete.</p>
          </div>
        </div>
      </div>

      {agents.length === 0 ? (
        <p className="border-t border-line px-5 py-4 text-[13px] leading-[1.55] text-muted">Available after a live run with agents registered on Monad.</p>
      ) : (
        <>
          <ul className="divide-y divide-line border-t border-line">
            {agents.map((a) => (
              <li key={a.agentId} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{a.agentName}</p>
                  <p className="text-[12px] text-muted">agent #{a.agentId}</p>
                </div>
                <StarPicker value={stars[a.agentId] ?? 5} onChange={(v) => setStars((s) => ({ ...s, [a.agentId]: v }))} label={a.agentName} disabled={busy} />
              </li>
            ))}
          </ul>
          <div className="border-t border-line p-4">
            <Button className="w-full" onClick={seal} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MonadMark className="h-4 brightness-0 invert" />}
              {busy ? "Sealing on Monad…" : "Seal on Monad"}
            </Button>
            {error && <p className="mt-3 text-[13px] leading-[1.5] text-[#c2410c]" role="alert">{error}</p>}
          </div>
        </>
      )}
    </div>
  );
}

function Sealed({ proof }: { proof: TripSeal }) {
  return (
    <div className="dark-surface relative overflow-hidden rounded-[var(--radius-card)] bg-[linear-gradient(150deg,#8f7bff_0%,#6e54ff_45%,#3a1ca8_100%)] p-5 text-paper shadow-[0_30px_60px_-36px_rgb(110_84_255/0.7)]">
      <MonadMark className="pointer-events-none absolute -bottom-10 -right-8 h-40 opacity-[0.12] brightness-0 invert" />
      <div className="relative">
        <div className="flex items-center gap-2">
          <SealCheck className="size-5" weight="fill" aria-hidden />
          <h2 className="text-[16px] font-semibold">Sealed on Monad</h2>
        </div>
        <p className="mt-1 text-[13px] text-white/75">{new Date(proof.sealedAt).toLocaleString()}{proof.blockNumber ? ` · block ${proof.blockNumber}` : ""}</p>
        <ul className="mt-4 space-y-2">
          {proof.ratings.map((r) => (
            <li key={r.agentId} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="truncate">{r.agentName}</span>
              <span className="flex shrink-0 gap-0.5" aria-label={`${r.stars} of 5 stars`}>
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn("size-3.5", n <= r.stars ? "text-lime" : "text-white/30")} weight="fill" aria-hidden />)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1.5 border-t border-white/20 pt-4 font-mono text-[11.5px]">
          <div className="flex justify-between gap-3"><dt className="text-white/60">Fingerprint</dt><dd>{shortHash(proof.tripHash, 6)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-white/60">Contract</dt><dd>{shortHash(proof.contract, 4)}</dd></div>
        </dl>
        <a href={proof.txHash ? explorer.tx(proof.txHash) : explorer.address(proof.contract)} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#3a1ca8] transition-opacity hover:opacity-90">
          View on MonadVision <ArrowUpRight className="size-3.5" weight="bold" aria-hidden />
        </a>
      </div>
    </div>
  );
}

function StarPicker({ value, onChange, label, disabled }: { value: number; onChange: (v: number) => void; label: string; disabled?: boolean }) {
  return (
    <div className="flex shrink-0" role="radiogroup" aria-label={`Rate ${label}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          disabled={disabled}
          onClick={() => onChange(n)}
          className="flex size-7 items-center justify-center rounded-full transition-transform hover:scale-110 disabled:opacity-60"
        >
          <Star className={cn("size-[18px] transition-colors", n <= value ? "text-[#6e54ff]" : "text-line")} weight="fill" aria-hidden />
        </button>
      ))}
    </div>
  );
}

function uniqueAgents(trip: Trip): Array<{ agentId: string; agentName: string }> {
  const seen = new Map<string, string>();
  for (const i of trip.items) if (i.agentId && !seen.has(i.agentId)) seen.set(i.agentId, i.agentName);
  return [...seen].map(([agentId, agentName]) => ({ agentId, agentName }));
}
