"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FileText, Lightning, Search, ShieldCheck, Wallet, type IconType } from "@/components/ui/icons";
import { MonadMark } from "@/components/brand/monad-logo";
import { cn } from "@/lib/cn";

/**
 * Pipeline: one agent run as a node graph. Three sequential steps, then a fork
 * into the two outputs (settled payments and the trip file). Phases advance on
 * a timer, and CSS transitions do the drawing, so there is no per-frame React work.
 */
type Node = { title: string; sub: string; icon: IconType; monad?: boolean };

const STEPS: Node[] = [
  { title: "Your request", sub: "traveler.md · €1,500", icon: Lightning },
  { title: "Find agents", sub: "ERC-8004 registry", icon: Search, monad: true },
  { title: "Policy guard", sub: "402 checked · 0.03 cap", icon: ShieldCheck },
];
const OUTPUTS: Node[] = [
  { title: "Pay via x402", sub: "3 × 0.01 USDC", icon: Wallet, monad: true },
  { title: "Save trip.md", sub: "Itinerary + receipts", icon: FileText },
];

// phase: 0 idle · 1 n0 · 2 l0 · 3 n1 · 4 l1 · 5 n2 · 6 fork · 7 outputs
const DELAYS = [500, 450, 700, 450, 700, 450, 700, 2800];

function usePhase() {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setPhase(7));
      return () => cancelAnimationFrame(id);
    }
    let timer = 0;
    let current = 0;
    const step = () => {
      current = current >= 7 ? 0 : current + 1;
      setPhase(current);
      timer = window.setTimeout(step, current === 0 ? 900 : DELAYS[current]);
    };
    const io = new IntersectionObserver(([e]) => {
      window.clearTimeout(timer);
      if (e.isIntersecting) timer = window.setTimeout(step, DELAYS[current]);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  return { ref, phase };
}

function NodeCard({ node, done }: { node: Node; done: boolean }) {
  return (
    <div
      className={cn(
        "relative flex h-[72px] w-full items-center gap-3 rounded-[18px] border bg-paper px-3.5 transition-[border-color,box-shadow] duration-500",
        done ? "border-violet/60 shadow-[0_12px_32px_-14px_rgb(109_79_216/0.35)]" : "border-line shadow-[0_6px_18px_-12px_rgb(16_16_16/0.12)]",
      )}
    >
      <span className="relative flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-surface">
        <node.icon className={cn("size-[19px] transition-colors duration-500", done ? "text-ink" : "text-muted")} weight={done ? "bold" : "regular"} aria-hidden />
        <span
          className={cn(
            "absolute -bottom-1 -right-1 flex size-[18px] items-center justify-center rounded-full bg-success ring-2 ring-paper transition-all duration-300",
            done ? "scale-100 opacity-100" : "scale-50 opacity-0",
          )}
        >
          <Check className="size-2.5 text-paper" weight="bold" />
        </span>
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold tracking-[-0.01em]">
          <span className="truncate">{node.title}</span>
          {node.monad && <MonadMark className="h-3 shrink-0" />}
        </span>
        <span className="block truncate text-[13px] text-muted">{node.sub}</span>
      </span>
    </div>
  );
}

/** Straight connector that fills with violet when `on`: horizontal on desktop, vertical on mobile. */
function Connector({ on, mobileOnly }: { on: boolean; mobileOnly?: boolean }) {
  return (
    <span className={cn("relative mx-auto block h-8 w-0.5 shrink-0 bg-line lg:mx-0 lg:h-0.5 lg:w-auto lg:min-w-8 lg:flex-1", mobileOnly && "lg:hidden")} aria-hidden>
      <span className={cn("absolute inset-0 origin-top bg-violet-deep transition-transform duration-700 ease-out lg:origin-left", on ? "scale-100" : "scale-0")} />
    </span>
  );
}

/** Desktop fork into the two outputs, stroked on via pathLength=1 and a dash offset. */
function Fork({ on }: { on: boolean }) {
  // Output column: two 72px cards with a 16px gap, so the branch centres sit at y=36 and y=124.
  const paths = ["M0 80 H14 Q24 80 24 70 V46 Q24 36 34 36 H56", "M0 80 H14 Q24 80 24 90 V114 Q24 124 34 124 H56"];
  return (
    <svg viewBox="0 0 56 160" className="hidden h-[160px] w-14 shrink-0 lg:block" fill="none" aria-hidden>
      {paths.map((d) => (
        <g key={d}>
          <path d={d} stroke="var(--border)" strokeWidth="2" />
          <path
            d={d}
            pathLength={1}
            stroke="var(--violet-deep)"
            strokeWidth="2"
            strokeDasharray="1"
            strokeDashoffset={on ? 0 : 1}
            style={{ transition: "stroke-dashoffset 700ms ease-out" }}
          />
        </g>
      ))}
    </svg>
  );
}

export function PipelineSection() {
  const { ref, phase } = usePhase();

  return (
    <section id="how-it-works" className="scroll-mt-24 py-24 md:py-32">
      <div className="container-page">
        <div className="mx-auto max-w-[720px] text-center">
          <h2 className="text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] md:text-[56px]">
            One request.
            <br />
            Every step verifiable.
          </h2>
          <p className="mx-auto mt-5 max-w-[540px] text-[16px] leading-[1.6] text-muted text-pretty md:text-[18px]">
            Your agent finds verified services on Monad and pays only after the policy guard approves. Every payment ends as a receipt in your trip.
          </p>
        </div>

        <div
          ref={ref}
          className="relative mx-auto mt-14 max-w-[1180px] overflow-hidden rounded-[32px] border border-line bg-paper px-5 py-10 md:mt-16 md:px-10 lg:py-20"
        >
          <div className="grid-dots pointer-events-none absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black,transparent)]" aria-hidden />
          <div className="relative mx-auto flex max-w-[320px] flex-col lg:max-w-none lg:flex-row lg:items-center">
            {STEPS.map((node, i) => (
              <div key={node.title} className="contents">
                <div className="lg:w-[236px] lg:shrink-0">
                  <NodeCard node={node} done={phase >= i * 2 + 1} />
                </div>
                {i < STEPS.length - 1 ? <Connector on={phase >= i * 2 + 2} /> : <Connector on={phase >= 6} mobileOnly />}
              </div>
            ))}
            <Fork on={phase >= 6} />
            <div className="flex flex-col gap-3 lg:w-[236px] lg:shrink-0 lg:gap-4">
              {OUTPUTS.map((node) => (
                <NodeCard key={node.title} node={node} done={phase >= 7} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
