"use client";

import Image from "next/image";
import Link from "next/link";
import tripCover from "../../../public/images/hero.jpg";
import { MarkdownPreview } from "@/components/ui/markdown-preview";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Download, Map, Trash2 } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/workspace/app-shell";
import { SealCard } from "@/components/workspace/seal-card";
import { download, shortHash } from "@/lib/client/ndjson";
import { useHydrated, useWorkspace, workspace } from "@/lib/client/local-store";
import { explorer } from "@/lib/monad/constants";
import { formatEur, formatUsdc } from "@/lib/money";
import { toTripMarkdown } from "@/lib/trip/trip";

export function TripsList() {
  const hydrated = useHydrated();
  const trips = useWorkspace((s) => s.trips);
  return (
    <>
      <PageHeader title="Trips" description="Plans your agent built from returned offers. Saved in this browser." actions={<ButtonLink href="/app">New plan</ButtonLink>} />
      <div className="px-4 py-6 md:px-8 md:py-8">
        {!hydrated ? (
          <div className="skeleton h-32 rounded-[var(--radius-card)]" />
        ) : trips.length === 0 ? (
          <Empty />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {trips.map((t) => (
              <li key={t.id}>
                <Link href={`/app/trips/${t.id}`} className="group block h-full overflow-hidden rounded-[24px] border border-line/80 bg-paper shadow-[0_1px_2px_rgb(16_16_16/0.04),0_18px_40px_-30px_rgb(16_16_16/0.22)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgb(16_16_16/0.35)]">
                  <div className="relative h-36 overflow-hidden">
                    <Image src={tripCover} alt="" fill placeholder="blur" sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  </div>
                  <div className="p-5">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="sample">Not booked</Badge>
                    {t.payments.length > 0 && <Badge tone="success">{t.payments.length} on-chain receipt{t.payments.length > 1 ? "s" : ""}</Badge>}
                    {t.proof && <Badge tone="violet">Sealed on Monad</Badge>}
                  </div>
                  <h2 className="mt-4 text-[19px] font-semibold tracking-[-0.015em]">{t.title}</h2>
                  <p className="mt-1 text-[13px] text-muted">{t.nights} nights · {t.guests} guests · {new Date(t.createdAt).toLocaleDateString()}</p>
                  <div className="mt-6 flex items-end justify-between">
                    <p className="text-[20px] font-semibold tabular">{formatEur(t.totalMinor)}</p>
                    <ArrowRight className="size-5 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" aria-hidden />
                  </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Empty() {
  return (
    <Panel className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-surface"><Map className="size-5" aria-hidden /></span>
      <h2 className="mt-4 text-[18px] font-semibold">No trips yet</h2>
      <p className="mt-1 max-w-[360px] text-[14px] text-muted">Describe a trip to your agent and it will build one from real provider responses.</p>
      <ButtonLink href="/app" className="mt-6">Plan a trip</ButtonLink>
    </Panel>
  );
}

export function TripDetail() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const trip = useWorkspace((s) => s.trips.find((t) => t.id === id));
  const [receipts, setReceipts] = useState(true);
  const router = useRouter();

  if (!hydrated) return <div className="skeleton m-8 h-64 rounded-[var(--radius-card)]" />;
  if (!trip) {
    return (
      <div className="px-4 py-6 md:px-8 md:py-8">
        <Panel className="px-6 py-16 text-center">
          <h1 className="text-[20px] font-semibold">Trip not found in this browser</h1>
          <p className="mt-1 text-[14px] text-muted">Trips are stored locally. They do not sync between devices.</p>
          <ButtonLink href="/app/trips" variant="secondary" className="mt-6">All trips</ButtonLink>
        </Panel>
      </div>
    );
  }

  const md = toTripMarkdown(trip, { includeReceipts: receipts });
  return (
    <>
      <PageHeader
        title={trip.title}
        description={`“${trip.request}”`}
        actions={
          <>
            <Button variant="secondary" onClick={() => download(`trip-${trip.id}.md`, md)}><Download className="size-4" aria-hidden /> Export trip.md</Button>
            <Button
              variant="ghost"
              aria-label="Delete trip"
              onClick={() => {
                if (confirm("Delete this trip from this browser? On-chain receipts remain public and cannot be deleted.")) {
                  workspace.deleteTrip(trip.id);
                  router.push("/app/trips");
                }
              }}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </>
        }
      />
      <div className="px-4 pt-6 md:px-8 md:pt-8">
        <div className="relative h-[200px] overflow-hidden rounded-[24px] md:h-[260px]">
          <Image src={tripCover} alt="" fill priority placeholder="blur" sizes="(min-width: 1024px) 1100px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" aria-hidden />
          <div className="absolute bottom-5 left-5 flex flex-wrap gap-2 md:bottom-6 md:left-7">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-paper backdrop-blur-md">Sample · Not booked</span>
            {trip.payments.length > 0 && <span className="rounded-full bg-lime px-2.5 py-1 text-[12px] font-semibold">{trip.payments.length} verified receipt{trip.payments.length > 1 ? "s" : ""}</span>}
            {trip.proof && <span className="rounded-full bg-[#6e54ff] px-2.5 py-1 text-[12px] font-semibold text-paper">Sealed on Monad</span>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 md:px-8 md:py-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className="space-y-6">
          <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4">
            {[
              ["Status", "Sample · Not booked"],
              ["Estimated total", formatEur(trip.totalMinor)],
              ["Travel budget", formatEur(trip.budgetMinor)],
              ["Service fees", trip.payments.length ? formatUsdc(trip.payments.reduce((s, p) => s + BigInt(p.amountAtomic || "0"), 0n)) : "None"],
            ].map(([k, v]) => (
              <div key={k} className="bg-paper p-4">
                <p className="text-[12px] text-muted">{k}</p>
                <p className="mt-1 text-[15px] font-semibold tabular">{v}</p>
              </div>
            ))}
          </Panel>

          <Panel>
            <h2 className="border-b border-line px-5 py-4 text-[16px] font-semibold">Itinerary</h2>
            <ol className="divide-y divide-line">
              {trip.itinerary.map((d) => (
                <li key={d.day} className="grid gap-1 px-5 py-4 sm:grid-cols-[120px_1fr]">
                  <p className="text-[13px] font-semibold text-muted">Day {d.day}</p>
                  <div>
                    <p className="text-[15px] font-semibold">{d.title}</p>
                    <p className="mt-0.5 text-[14px] text-ink/75">{d.items.join(" · ")}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel>
            <h2 className="border-b border-line px-5 py-4 text-[16px] font-semibold">Offers</h2>
            <ul className="divide-y divide-line">
              {trip.items.map((i) => (
                <li key={i.offerId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-[15px] font-semibold">{i.title}</p>
                    <p className="text-[13px] text-muted">{i.agentName} · {i.agentId ? `agent #${i.agentId}` : "sample agent"} · {i.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[15px] font-semibold tabular">{formatEur(i.totalMinor)}</p>
                    <p className="text-[12px] text-muted">{i.priceSource === "paid-quote" ? `Firm sample quote ${i.quoteId}` : "Indicative price"}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <h2 className="border-b border-line px-5 py-4 text-[16px] font-semibold">Digital service transactions</h2>
            {trip.payments.length === 0 ? (
              <p className="px-5 py-4 text-[14px] text-muted">None. This plan used indicative prices; nothing was paid.</p>
            ) : (
              <ul className="divide-y divide-line">
                {trip.payments.map((p) => (
                  <li key={p.txHash} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="text-[14px] font-semibold">{p.provider}</p>
                      <p className="text-[12px] text-muted">{formatUsdc(p.amountAtomic || "0")} · block {p.blockNumber} · Monad Testnet</p>
                    </div>
                    <a className="inline-flex items-center gap-1 font-mono text-[12px] font-medium hover:underline" href={explorer.tx(p.txHash)} target="_blank" rel="noreferrer">
                      {shortHash(p.txHash)} <ArrowUpRight className="size-3" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <SealCard trip={trip} />
          <div>
          <div className="overflow-hidden rounded-[var(--radius-card)] bg-ink text-paper">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <span className="font-mono text-[12px] text-white/75">trip.md</span>
              <label className="flex items-center gap-2 text-[12px] text-white/65">
                <input type="checkbox" checked={receipts} onChange={(e) => setReceipts(e.target.checked)} className="accent-lime" />
                Include receipts
              </label>
            </div>
            <pre className="max-h-[70dvh] overflow-auto p-5 font-mono text-[12px] leading-[1.7] text-white/80"><MarkdownPreview source={md} /></pre>
          </div>
          <p className="mt-3 text-[12px] leading-[1.5] text-muted">Wallet addresses and transaction hashes are public, correlatable identifiers. Include them only if you want to.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
