"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, BedDouble, CarFront, Check, Compass, FileText, Loader2, Map, Network, Sailboat, Settings, ShieldCheck } from "@/components/ui/icons";
import { LogoMark } from "@/components/brand/logo";
import { MonadMark } from "@/components/brand/monad-logo";
import { cn } from "@/lib/cn";

/**
 * A looping, faithful replay of the real workspace flow (same steps, same UI
 * language) with sample values. Driven by a single timeline clock; pauses when
 * off-screen and renders the final state under prefers-reduced-motion.
 */
const LOOP_MS = 15_000;
const REQUEST = "Plan five nights in Antalya for two. A sea view hotel, a boat tour and airport transfers. Under €1,500.";

const T = {
  typeEnd: 2300,
  run: 2500,
  memory: 3000,
  discover: 3900,
  offers: 4900,
  approvalShow: 5200,
  approve: 6700,
  payStart: 7000,
  payEnd: 9800,
  trip: 10300,
  fade: 14300,
};

const STEPS = [
  { label: "Memory", at: T.memory },
  { label: "Discovery", at: T.discover },
  { label: "Offers", at: T.offers },
  { label: "Approval", at: T.approve },
  { label: "Payment", at: T.payEnd },
  { label: "Trip", at: T.trip + 400 },
];

const PROVIDERS = [
  { slug: "azure-bay-hotels", name: "Azure Bay Hotels", offer: "Sea View Deluxe Room", price: "€985", icon: BedDouble },
  { slug: "bluewater-boat", name: "Bluewater Boat Tours", offer: "Private sunset cruise", price: "€260", icon: Sailboat },
  { slug: "coastal-transfers", name: "Coastal Transfers", offer: "Private return transfer", price: "€90", icon: CarFront },
];

const STAGES = ["Requested", "Authorized", "Submitted", "Settled", "Confirmed"];

const TRACE: Array<{ at: number; text: string; tone: "info" | "chain" | "ok" }> = [
  { at: T.memory, text: "Read travel memory (traveler.md)", tone: "info" },
  { at: T.discover - 300, text: "ownerOf · tokenURI · getAgentWallet on Monad", tone: "chain" },
  { at: T.discover, text: "Registry returned 3/3 live agents", tone: "chain" },
  { at: T.offers - 400, text: "7 sample offers compared within budget", tone: "info" },
  { at: T.offers, text: "3 quote endpoints answered HTTP 402", tone: "chain" },
  { at: T.approve, text: "Approved 0.03 USDC service budget · 10 min", tone: "info" },
  { at: T.payStart + 600, text: "Policy check passed: payee = agent wallet", tone: "info" },
  { at: T.payStart + 1500, text: "Facilitator settled · verifying receipts", tone: "chain" },
  { at: T.payEnd, text: "3 payments confirmed on Monad", tone: "ok" },
  { at: T.trip + 400, text: "Trip saved as trip.md", tone: "ok" },
];

function useTimeline() {
  const ref = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setT(T.trip + 1000));
      return () => cancelAnimationFrame(id);
    }
    let visible = false;
    let elapsed = 0;
    let last = performance.now();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      last = performance.now();
    }, { threshold: 0.25 });
    io.observe(el);
    const id = window.setInterval(() => {
      const now = performance.now();
      if (visible) {
        elapsed = (elapsed + (now - last)) % LOOP_MS;
        setT(elapsed);
      }
      last = now;
    }, 80);
    return () => {
      io.disconnect();
      window.clearInterval(id);
    };
  }, []);

  return { ref, t };
}

export function ProductLoop({ agentIds }: { agentIds: Record<string, string> }) {
  const { ref, t } = useTimeline();
  const typed = REQUEST.slice(0, Math.round((Math.min(t, T.typeEnd) / T.typeEnd) * REQUEST.length));
  const stage = t < T.discover ? "start" : t < T.approvalShow ? "offers" : t < T.payStart ? "approval" : t < T.trip ? "pay" : "trip";

  return (
    <div ref={ref} className="relative mx-auto max-w-[1180px]">
      <div className="pointer-events-none absolute -inset-x-6 -top-12 bottom-1/3 rounded-full bg-[radial-gradient(ellipse_at_center,rgb(167_139_250/0.28),transparent_70%)] blur-3xl" aria-hidden />
      <div className="@container relative overflow-hidden rounded-[24px] border border-line bg-paper shadow-[0_50px_100px_-50px_rgb(16_16_16/0.45)]">
      <div className={cn("flex h-[620px] flex-col bg-paper transition-opacity duration-700 @4xl:h-[640px]", t > T.fade && "opacity-0")}>
        {/* Window chrome */}
        <div className="flex items-center gap-3 border-b border-line bg-canvas px-4 py-3">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-[#e5e5e2]" />
            <span className="size-2.5 rounded-full bg-[#e5e5e2]" />
            <span className="size-2.5 rounded-full bg-[#e5e5e2]" />
          </span>
          <span className="mx-auto rounded-full border border-line bg-paper px-4 py-1 font-mono text-[11px] text-muted">tatilasistani.com/app</span>
          <span className="hidden rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted @2xl:inline">Replay · sample values</span>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 @4xl:grid-cols-[64px_minmax(0,1fr)] @6xl:grid-cols-[64px_minmax(0,1fr)_280px]">
          {/* Rail */}
          <div className="hidden flex-col items-center gap-2 border-r border-line py-4 @4xl:flex">
            <LogoMark className="mb-3 size-7" />
            {[Compass, FileText, Map, Network, Activity, Settings].map((Icon, i) => (
              <span key={i} className={cn("flex size-10 items-center justify-center rounded-full", i === 0 ? "bg-ink text-paper" : "text-muted")}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
            ))}
          </div>

          {/* Main */}
          <div className="flex min-w-0 flex-col gap-4 overflow-hidden bg-canvas p-4 @4xl:p-5">
            <div className="rounded-[16px] border border-line bg-paper p-4">
              <p className="text-[15px] font-semibold tracking-[-0.01em]">Where to next?</p>
              <p className="mt-2 min-h-[44px] rounded-[12px] bg-canvas px-3 py-2.5 text-[13px] leading-[1.5] text-ink/85">
                {typed}
                {t < T.run && <span className="ml-0.5 inline-block h-4 w-px animate-pulse bg-ink align-middle" />}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <span className="hidden rounded-full bg-surface px-2.5 py-1 text-[11px] text-muted @xl:inline-block">Memory · relaxed · 2 travelers · €800–€1,500</span>
                <span className={cn("ml-auto whitespace-nowrap rounded-full bg-ink px-4 py-2 text-[12px] font-semibold text-paper transition-transform duration-200", t > T.run - 150 && t < T.run + 150 && "scale-95")}>
                  {t > T.run && t < T.trip ? <span className="flex items-center gap-1.5"><Loader2 className="size-3 animate-spin" /> Running</span> : "Run agent"}
                </span>
              </div>
            </div>

            <ol className="grid grid-cols-3 gap-2 @4xl:grid-cols-6">
              {STEPS.map((s, i) => {
                const done = t >= s.at;
                const active = !done && t > T.run && (i === 0 || t >= STEPS[i - 1].at);
                return (
                  <li key={s.label} className={cn("flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-300", done ? "border-ink bg-ink text-paper" : active ? "border-violet-deep/40 bg-violet/12 text-violet-deep" : "border-line bg-paper text-muted")}>
                    {done ? <Check className="size-3 shrink-0" /> : active ? <Loader2 className="size-3 shrink-0 animate-spin" /> : <span className="size-3 shrink-0 rounded-full border border-current opacity-50" />}
                    <span className="truncate">{s.label}</span>
                  </li>
                );
              })}
            </ol>

            <div className="relative min-h-0 flex-1">
              <AnimatePresence mode="wait">
                {stage === "start" && t > T.run && (
                  <Panel key="discover">
                    <p className="text-[13px] font-semibold">Discovering agents on Monad</p>
                    <div className="mt-3 grid gap-2 @2xl:grid-cols-3">
                      {PROVIDERS.map((p, i) => (
                        <motion.div key={p.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: t > T.memory + i * 220 ? 1 : 0, y: 0 }} className="rounded-[12px] border border-line p-3">
                          <p.icon className="size-4" />
                          <p className="mt-2 text-[12px] font-semibold">{p.name}</p>
                          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-lime px-2 py-0.5 text-[10px] font-semibold">
                            <span className="size-1 rounded-full bg-ink" /> {agentIds[p.slug] ? `On-chain · #${agentIds[p.slug]}` : "ERC-8004"}
                          </p>
                        </motion.div>
                      ))}
                    </div>
                  </Panel>
                )}
                {(stage === "offers" || stage === "approval") && (
                  <Panel key="offers">
                    <div className="flex items-baseline justify-between">
                      <p className="text-[13px] font-semibold">Selected offers</p>
                      <p className="text-[13px] font-semibold tabular">€1,335 <span className="font-normal text-muted">/ €1,500</span></p>
                    </div>
                    <ul className="mt-2 divide-y divide-line">
                      {PROVIDERS.map((p) => (
                        <li key={p.slug} className="flex items-center gap-3 py-2">
                          <span className="flex size-8 items-center justify-center rounded-[10px] bg-surface"><p.icon className="size-4" /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-semibold">{p.offer}</span>
                            <span className="block text-[11px] text-muted">{p.name}</span>
                          </span>
                          <span className="text-right">
                            <span className="block text-[12px] font-semibold tabular">{p.price}</span>
                            <span className="block font-mono text-[10px] text-muted">402 · 0.01 USDC</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                    <AnimatePresence>
                      {stage === "approval" && (
                        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute inset-x-3 bottom-3 rounded-[14px] bg-ink p-4 text-paper shadow-[0_24px_48px_-16px_rgb(16_16_16/0.55)]">
                          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55"><ShieldCheck className="size-3.5" /> Approval required</p>
                          <p className="mt-1.5 text-[15px] font-semibold">Pay 0.03 USDC for 3 firm quotes?</p>
                          <div className="mt-3 flex items-center gap-2">
                            <span className={cn("rounded-full bg-paper px-4 py-2 text-[12px] font-semibold text-ink transition-transform", t > T.approve - 200 && "scale-95 bg-lime")}>Approve and pay</span>
                            <span className="text-[11px] text-white/55">Monad Testnet · expires in 10 min</span>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Panel>
                )}
                {stage === "pay" && (
                  <Panel key="pay">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-2 text-[13px] font-semibold">x402 payments <MonadMark className="h-3.5" /></p>
                      <p className="text-[11px] text-muted">Confirmed only after receipt verification</p>
                    </div>
                    <ul className="mt-3 space-y-3">
                      {PROVIDERS.map((p, i) => {
                        const reached = Math.floor((t - T.payStart - i * 280) / 480);
                        return (
                          <li key={p.slug}>
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-semibold">{p.name}</span>
                              <span className={cn("font-mono text-[11px] text-muted transition-opacity", reached >= 3 ? "opacity-100" : "opacity-0")}>0.01 USDC · verified</span>
                            </div>
                            <div className="mt-1.5 grid grid-cols-5 gap-1">
                              {STAGES.map((s, si) => (
                                <span key={s} className="flex flex-col gap-1">
                                  <span className={cn("h-1.5 rounded-full transition-colors duration-500", si <= reached ? (si === 4 ? "bg-success" : "bg-ink") : "bg-surface")} />
                                  <span className={cn("text-[10px]", si <= reached ? "font-semibold" : "text-muted")}>{s}</span>
                                </span>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </Panel>
                )}
                {stage === "trip" && (
                  <Panel key="trip">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex gap-1.5">
                          <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">Sample · Not booked</span>
                          <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">3 verified receipts</span>
                        </div>
                        <p className="mt-2 text-[18px] font-semibold tracking-[-0.02em]">Antalya getaway</p>
                        <p className="text-[12px] text-muted">5 nights · 2 guests · 3 services</p>
                      </div>
                      <div className="flex gap-5 text-right">
                        <div><p className="text-[11px] text-muted">Total</p><p className="text-[16px] font-semibold tabular">€1,335</p></div>
                        <div><p className="text-[11px] text-muted">Budget left</p><p className="text-[16px] font-semibold tabular">€165</p></div>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-[12px] bg-line">
                      {[["Day 1", "Arrival", "Transfer · check in"], ["Day 3", "On the water", "Private sunset cruise"], ["Day 6", "Departure", "Return transfer"]].map(([d, title, sub]) => (
                        <div key={d} className="bg-paper p-2.5">
                          <p className="text-[10px] font-semibold text-muted">{d}</p>
                          <p className="text-[12px] font-semibold">{title}</p>
                          <p className="truncate text-[11px] text-muted">{sub}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 hidden gap-2 @2xl:grid @2xl:grid-cols-3">
                      {PROVIDERS.map((p) => (
                        <div key={p.slug} className="flex items-center justify-between rounded-[12px] border border-line px-3 py-2">
                          <span className="min-w-0">
                            <span className="block truncate text-[11px] font-semibold">{p.name}</span>
                            <span className="block font-mono text-[10px] text-muted">0.01 USDC · x402</span>
                          </span>
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><Check className="size-3" /></span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 font-mono text-[11px]"><FileText className="size-3.5" /> trip.md exported</p>
                  </Panel>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Trace */}
          <div className="hidden flex-col border-l border-line @6xl:flex">
            <p className="border-b border-line px-4 py-3 text-[13px] font-semibold">Agent trace</p>
            <ol className="flex-1 space-y-2.5 overflow-hidden px-4 py-3">
              {TRACE.filter((e) => t >= e.at).map((e) => (
                <motion.li key={e.text} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-2.5 text-[12px] leading-[1.45]">
                  <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", e.tone === "chain" ? "bg-violet-deep" : e.tone === "ok" ? "bg-success" : "bg-muted")} />
                  <span className="text-ink/80">{e.text}</span>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0 overflow-hidden rounded-[16px] border border-line bg-paper p-4"
    >
      {children}
    </motion.div>
  );
}
