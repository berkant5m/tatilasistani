"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight, ArrowUpRight, BedDouble, CarFront, Check, CircleAlert, CircleDashed, Download, FileText, Loader2, Lock,
  RotateCcw, Sailboat, ShieldCheck, Sparkles, X,
} from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/workspace/app-shell";
import { OperatorUnlock } from "@/components/workspace/operator-unlock";
import { useAgentRun, type PaymentStage, type RunState } from "@/components/workspace/use-agent-run";
import type { SelectedOffer, StepId } from "@/lib/agent/events";
import { download, shortHash } from "@/lib/client/ndjson";
import { useHydrated, useWorkspace } from "@/lib/client/local-store";
import { cn } from "@/lib/cn";
import { explorer } from "@/lib/monad/constants";
import { formatEur, formatUsdc } from "@/lib/money";
import { toTripMarkdown } from "@/lib/trip/trip";

const EXAMPLES = [
  "Plan five nights in Antalya for two. Find a sea view hotel, a boat tour and airport transfers. Keep the trip under €1,500.",
  "Four nights in Bodrum for two, a quiet hotel and a sunset cruise, under €1,200.",
  "A week in Fethiye for four with an all-inclusive family hotel and shared transfers, budget €2,500.",
];

const CATEGORY_ICON = { accommodation: BedDouble, activity: Sailboat, transfer: CarFront } as const;

export function AgentWorkspace() {
  const run = useAgentRun();
  const { state } = run;
  const [request, setRequest] = useState(EXAMPLES[0]);
  const busy = state.phase === "planning" || state.phase === "approving" || state.phase === "paying";

  // Build the trip automatically once paid quotes are in — from returned data only.
  const { finish } = run;
  useEffect(() => {
    if (state.phase === "paid") finish();
  }, [state.phase, finish]);

  return (
    <div className="px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto max-w-[1240px]">
        <Composer request={request} setRequest={setRequest} busy={busy} phase={state.phase} onRun={() => run.plan(request)} onReset={run.reset} />

        {state.phase !== "idle" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              <Steps state={state} />
              {state.error && state.phase === "error" && (
                <Notice tone="danger" title="The agent stopped">{state.error}</Notice>
              )}
              {state.selected.length > 0 && <Offers state={state} />}
              {(state.phase === "review" || state.phase === "approving") && (
                <Approval state={state} onApprove={run.approveAndPay} onSkip={run.finish} onUnlocked={run.refreshAccess} />
              )}
              {Object.keys(state.payments).length > 0 && <Payments state={state} />}
              {state.trip && <TripSummary state={state} />}
            </div>
            <Trace state={state} onCancel={state.phase === "planning" ? run.cancel : undefined} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Composer ──────────────────────────────────────────────────────────────── */

function Composer({ request, setRequest, busy, phase, onRun, onReset }: { request: string; setRequest: (v: string) => void; busy: boolean; phase: RunState["phase"]; onRun: () => void; onReset: () => void }) {
  const hydrated = useHydrated();
  const profile = useWorkspace((s) => s.profile);
  const ref = useRef<HTMLTextAreaElement>(null);

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 md:px-6">
        <div className="flex items-center gap-2 text-[13px]">
          <FileText className="size-4 text-muted" aria-hidden />
          <span className="text-muted">Memory:</span>
          {hydrated ? (
            <span className="font-medium">
              {profile.travel_style} · {profile.travelers} travelers · €{profile.budget_range.min}–€{profile.budget_range.max}
            </span>
          ) : (
            <span className="skeleton inline-block h-4 w-44 rounded-full" />
          )}
          <Link href="/app/memory" className="font-semibold underline-offset-4 hover:underline">Edit</Link>
        </div>
        <Badge tone="sample">Scripted planner · no LLM</Badge>
      </div>
      <form
        className="p-5 md:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && request.trim().length >= 8) onRun();
        }}
      >
        <label htmlFor="request" className="text-[20px] font-semibold tracking-[-0.02em] md:text-[24px]">
          Where to next?
        </label>
        <textarea
          id="request"
          ref={ref}
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
          }}
          rows={3}
          maxLength={600}
          disabled={busy}
          className="mt-3 w-full resize-none rounded-[var(--radius-panel)] border border-line bg-canvas p-4 text-[16px] leading-[1.55] outline-none transition-colors placeholder:text-muted focus:border-ink focus:bg-paper disabled:opacity-60"
          placeholder="Describe your trip…"
        />
        <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex, i) => (
              <button
                key={i}
                type="button"
                disabled={busy}
                onClick={() => {
                  setRequest(ex);
                  ref.current?.focus();
                }}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors disabled:opacity-50",
                  request === ex ? "border-ink bg-ink text-paper" : "border-line text-muted hover:border-ink/40 hover:text-ink",
                )}
              >
                {["Antalya getaway", "Bodrum + sunset", "Family week"][i]}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {phase !== "idle" && !busy && (
              <Button type="button" variant="secondary" onClick={onReset}>
                <RotateCcw className="size-4" aria-hidden /> New plan
              </Button>
            )}
            <Button type="submit" loading={phase === "planning"} disabled={busy || request.trim().length < 8}>
              {phase === "planning" ? "Planning…" : <>Run agent <ArrowRight className="size-4" aria-hidden /></>}
            </Button>
          </div>
        </div>
      </form>
    </Panel>
  );
}

/* ── Steps ─────────────────────────────────────────────────────────────────── */

const STEPS: Array<{ id: StepId; label: string }> = [
  { id: "memory", label: "Reading your memory" },
  { id: "discover", label: "Discovering agents" },
  { id: "offers", label: "Requesting offers" },
  { id: "approval", label: "Awaiting approval" },
  { id: "payment", label: "Settling payment" },
  { id: "trip", label: "Building your trip" },
];

function Steps({ state }: { state: RunState }) {
  return (
    <Panel className="p-5 md:p-6">
      <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
        {STEPS.map((step, i) => {
          const s = state.steps[step.id];
          const status = s?.status;
          return (
            <li key={step.id} className="flex gap-3">
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold transition-colors",
                  status === "done" && "border-ink bg-ink text-paper",
                  status === "active" && "border-violet-deep bg-violet/15 text-violet-deep",
                  status === "error" && "border-danger bg-danger/10 text-danger",
                  status === "skipped" && "border-line bg-surface text-muted",
                  !status && "border-line text-muted",
                )}
              >
                {status === "done" ? <Check className="size-3.5" /> : status === "active" ? <Loader2 className="size-3.5 animate-spin" /> : status === "error" ? <X className="size-3.5" /> : i + 1}
              </span>
              <div className="min-w-0">
                <p className={cn("text-[14px] font-semibold", !status && "text-muted")}>{step.label}</p>
                <p className="mt-0.5 text-[12px] leading-[1.45] text-muted">{s?.detail ?? (status === "skipped" ? "Skipped" : status === "active" ? "In progress…" : "Waiting")}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/* ── Offers ────────────────────────────────────────────────────────────────── */

function Offers({ state }: { state: RunState }) {
  const budget = state.intent?.budgetMinor ?? 0;
  return (
    <Panel>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4 md:px-6">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.01em]">Selected offers</h2>
          <p className="mt-0.5 text-[13px] text-muted">Best preference match within your travel budget. Sample data from fictional providers.</p>
        </div>
        <div className="text-right">
          <p className="text-[12px] text-muted">Indicative total</p>
          <p className="text-[20px] font-semibold tabular">
            {formatEur(state.indicativeTotalMinor)} <span className="text-[13px] font-medium text-muted">/ {formatEur(budget)}</span>
          </p>
        </div>
      </div>
      <ul className="divide-y divide-line">
        {state.selected.map((s) => (
          <OfferRow key={s.agentSlug} s={s} state={state} />
        ))}
      </ul>
      {!state.withinBudget && <p className="border-t border-line px-6 py-3 text-[13px] text-warning">No combination fits the budget; showing the closest option.</p>}
    </Panel>
  );
}

function OfferRow({ s, state }: { s: SelectedOffer; state: RunState }) {
  const Icon = CATEGORY_ICON[s.category];
  const agent = state.agents.find((a) => a.slug === s.agentSlug);
  const paid = state.quotes[s.agentSlug];
  return (
    <li className="grid gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-6">
      <div className="flex min-w-0 gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-surface">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-semibold">{s.offer.title}</p>
            {agent?.status === "registered" ? <Badge tone="live" dot>Agent #{s.agentId}</Badge> : <Badge tone="sample">Sample agent</Badge>}
          </div>
          <p className="mt-0.5 text-[13px] text-muted">
            {s.agentName} · {s.category} · {agent?.provenance ?? "catalog"}
          </p>
          <p className="mt-1 text-[13px] leading-[1.5] text-ink/75">{s.offer.summary}</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 md:flex-col md:items-end md:gap-1">
        <p className="text-[17px] font-semibold tabular">{formatEur(paid ? paid.quote.totalMinor : s.indicativeTotalMinor)}</p>
        {paid ? (
          <Badge tone="success">Firm sample quote · valid until {new Date(paid.quote.validUntil).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Badge>
        ) : s.challenge ? (
          <span className="font-mono text-[11px] text-muted">402 · {formatUsdc(s.challenge.amountAtomic)} for firm quote</span>
        ) : (
          <span className="text-[12px] text-muted">Indicative</span>
        )}
      </div>
    </li>
  );
}

/* ── Approval ──────────────────────────────────────────────────────────────── */

function Approval({ state, onApprove, onSkip, onUnlocked }: { state: RunState; onApprove: () => void; onSkip: () => void; onUnlocked: () => void }) {
  const payable = state.selected.filter((s) => s.challenge && s.agentId);
  const total = payable.reduce((sum, s) => sum + BigInt(s.challenge!.amountAtomic), 0n);
  const payTo = payable[0]?.challenge?.payTo;
  const allowed = state.live?.allowed;
  const reason = state.live?.reason;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <Panel className="overflow-hidden border-ink">
        <div className="bg-ink px-5 py-5 text-paper md:px-6">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/60">
            <ShieldCheck className="size-4" aria-hidden /> Approval required
          </div>
          <h2 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">
            {payable.length ? `Pay ${formatUsdc(total)} for ${payable.length} firm quote${payable.length > 1 ? "s" : ""}?` : "Live quotes unavailable"}
          </h2>
          <p className="mt-1.5 max-w-[620px] text-[14px] leading-[1.55] text-white/65">
            Providers answered with HTTP 402. This service-access budget is separate from your travel budget and is spent in
            test USDC on Monad Testnet. No booking is made.
          </p>
        </div>
        {payable.length > 0 && (
          <dl className="grid gap-x-6 gap-y-3 border-b border-line px-5 py-4 text-[13px] sm:grid-cols-2 md:px-6">
            <Row k="Amount" v={`${formatUsdc(payable[0].challenge!.amountAtomic)} per quote · cap ${formatUsdc(total)}`} />
            <Row k="Recipient" v={payTo ? <a className="font-mono underline-offset-4 hover:underline" href={explorer.address(payTo)} target="_blank" rel="noreferrer">{shortHash(payTo, 4)}</a> : "—"} />
            <Row k="Network" v="Monad Testnet (eip155:10143)" />
            <Row k="Expires" v="10 minutes after approval" />
            <Row k="Checks" v="Recipient = on-chain agent wallet, exact amount, asset, endpoint" />
            <Row k="Enforced by" v="Server-side policy before signing" />
          </dl>
        )}
        <div className="px-5 py-4 md:px-6">
          {allowed && payable.length > 0 ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button onClick={onApprove} loading={state.phase === "approving"} size="lg">
                Approve and pay {formatUsdc(total)}
              </Button>
              <Button variant="secondary" size="lg" onClick={onSkip} disabled={state.phase === "approving"}>
                Continue without paying
              </Button>
              <Badge tone="live" dot className="sm:ml-auto">Live · {state.live?.mode}</Badge>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-3 rounded-[var(--radius-panel)] bg-surface p-4 text-[13px] leading-[1.55]">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  {reason === "not_configured"
                    ? "Preview mode: live payments are not configured on this deployment. The 402 challenge above is real, but nothing will be paid."
                    : payable.length === 0
                      ? "These agents are not registered on-chain, so no live quote can be purchased."
                      : "Live payments use a shared test wallet and are limited to operator sessions. Public visitors can complete the plan with indicative prices."}
                </p>
              </div>
              {reason === "locked" && payable.length > 0 && <OperatorUnlock compact onUnlocked={onUnlocked} />}
              <Button variant="secondary" onClick={onSkip}>
                Continue with indicative prices <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          )}
          {state.error && state.phase === "review" && <p role="alert" className="mt-3 text-[13px] text-danger">{state.error}</p>}
        </div>
      </Panel>
    </motion.div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 sm:block">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right font-medium sm:mt-0.5 sm:text-left">{v}</dd>
    </div>
  );
}

/* ── Payments ──────────────────────────────────────────────────────────────── */

const STAGES: PaymentStage[] = ["requested", "authorized", "submitted", "settled", "confirmed"];
const STAGE_LABEL: Record<PaymentStage, string> = {
  requested: "Requested", authorized: "Authorized", submitted: "Submitted", settled: "Settled", confirmed: "Confirmed", failed: "Failed", rejected: "Rejected",
};

function Payments({ state }: { state: RunState }) {
  const p = state.permission;
  return (
    <Panel>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4 md:px-6">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.01em]">x402 payments</h2>
          <p className="mt-0.5 text-[13px] text-muted">Confirmed only after the receipt is verified on Monad.</p>
        </div>
        {p && (
          <p className="text-[13px] text-muted">
            Remaining service budget{" "}
            <span className="font-semibold text-ink tabular">{formatUsdc(BigInt(p.capAtomic) - BigInt(p.spentAtomic) - BigInt(p.reservedAtomic))}</span>
          </p>
        )}
      </div>
      <ul className="divide-y divide-line">
        {Object.entries(state.payments).map(([provider, pay]) => {
          const failed = pay.stage === "failed" || pay.stage === "rejected";
          const reached = STAGES.indexOf(pay.stage);
          return (
            <li key={provider} className="px-5 py-4 md:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-semibold">{state.selected.find((s) => s.agentSlug === provider)?.agentName ?? provider}</p>
                {pay.txHash && (
                  <a href={explorer.tx(pay.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[12px] font-medium underline-offset-4 hover:underline">
                    {shortHash(pay.txHash)} <ArrowUpRight className="size-3" aria-hidden />
                  </a>
                )}
              </div>
              <ol className="mt-3 flex items-center gap-1.5" aria-label={`Payment status: ${STAGE_LABEL[pay.stage]}`}>
                {STAGES.map((stage, i) => {
                  const done = !failed && i <= reached;
                  const current = !failed && i === reached && stage !== "confirmed";
                  return (
                    <li key={stage} className="flex flex-1 flex-col gap-1.5">
                      <span className={cn("h-1.5 rounded-full transition-colors duration-500", done ? (stage === "confirmed" ? "bg-success" : "bg-ink") : "bg-surface", current && "animate-pulse")} />
                      <span className={cn("text-[11px]", done ? "font-semibold text-ink" : "text-muted")}>{STAGE_LABEL[stage]}</span>
                    </li>
                  );
                })}
              </ol>
              {failed && <p className="mt-2 flex items-start gap-1.5 text-[13px] text-danger"><CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />{pay.message}</p>}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ── Trip summary ──────────────────────────────────────────────────────────── */

function TripSummary({ state }: { state: RunState }) {
  const trip = state.trip!;
  const remaining = trip.budgetMinor - trip.totalMinor;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
      <Panel className="overflow-hidden">
        <div className="grid gap-6 border-b border-line p-5 md:grid-cols-[1fr_auto] md:p-6">
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="sample">Sample · Not booked</Badge>
              {trip.payments.length > 0 && <Badge tone="success">{trip.payments.length} verified receipt{trip.payments.length > 1 ? "s" : ""}</Badge>}
            </div>
            <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.025em]">{trip.title}</h2>
            <p className="mt-1 text-[14px] text-muted">{trip.nights} nights · {trip.guests} guests · {trip.items.length} services</p>
          </div>
          <div className="grid grid-cols-2 gap-6 md:text-right">
            <div>
              <p className="text-[12px] text-muted">Estimated total</p>
              <p className="text-[22px] font-semibold tabular">{formatEur(trip.totalMinor)}</p>
            </div>
            <div>
              <p className="text-[12px] text-muted">Budget left</p>
              <p className={cn("text-[22px] font-semibold tabular", remaining < 0 && "text-danger")}>{formatEur(remaining)}</p>
            </div>
          </div>
        </div>
        <ol className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
          {trip.itinerary.map((d) => (
            <li key={d.day} className="bg-paper p-5">
              <p className="text-[12px] font-semibold text-muted">Day {d.day}</p>
              <p className="mt-1 text-[15px] font-semibold">{d.title}</p>
              <ul className="mt-2 space-y-1 text-[13px] leading-[1.5] text-ink/75">
                {d.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2 border-t border-line p-5 md:px-6">
          <ButtonLink href={`/app/trips/${trip.id}`}>Open trip <ArrowRight className="size-4" aria-hidden /></ButtonLink>
          <Button variant="secondary" onClick={() => download(`trip-${trip.id}.md`, toTripMarkdown(trip, { includeReceipts: true }))}>
            <Download className="size-4" aria-hidden /> Export trip.md
          </Button>
        </div>
      </Panel>
    </motion.div>
  );
}

/* ── Trace ─────────────────────────────────────────────────────────────────── */

function Trace({ state, onCancel }: { state: RunState; onCancel?: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [state.trace.length]);
  const tone = { info: "bg-muted", ok: "bg-success", warn: "bg-warning", error: "bg-danger", chain: "bg-violet-deep" } as const;
  return (
    <aside className="lg:sticky lg:top-6 lg:self-start">
      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold">
            <Sparkles className="size-4" aria-hidden /> Agent trace
          </h2>
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
          ) : (
            <span className="text-[12px] text-muted">{state.trace.length} events</span>
          )}
        </div>
        <div className="max-h-[420px] overflow-y-auto px-5 py-4 lg:max-h-[calc(100dvh-200px)]" aria-live="polite">
          {state.trace.length === 0 ? (
            <p className="flex items-center gap-2 text-[13px] text-muted"><CircleDashed className="size-4 animate-spin" aria-hidden /> Starting…</p>
          ) : (
            <ol className="space-y-3">
              <AnimatePresence initial={false}>
                {state.trace.map((t) => (
                  <motion.li key={t.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3 text-[13px] leading-[1.45]">
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", tone[t.tone])} aria-hidden />
                    <span className="min-w-0 break-words text-ink/85">{t.text}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          )}
          <div ref={end} />
        </div>
      </Panel>
    </aside>
  );
}

function Notice({ tone, title, children }: { tone: "danger" | "warning"; title: string; children: React.ReactNode }) {
  return (
    <div role="alert" className={cn("rounded-[var(--radius-panel)] border p-4 text-[14px]", tone === "danger" ? "border-danger/25 bg-danger/5" : "border-warning/25 bg-warning/5")}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-ink/75">{children}</p>
    </div>
  );
}
