"use client";

import { useState } from "react";
import { ArrowUpRight, Link2, Monitor } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel } from "@/components/workspace/app-shell";
import { shortHash } from "@/lib/client/ndjson";
import { useHydrated, useWorkspace, type ActivityEvent } from "@/lib/client/local-store";
import { cn } from "@/lib/cn";
import { explorer } from "@/lib/monad/constants";
import { formatUsdc } from "@/lib/money";

export function ActivityLog() {
  const hydrated = useHydrated();
  const activity = useWorkspace((s) => s.activity);
  const [scope, setScope] = useState<"all" | "onchain" | "offchain">("all");
  const items = activity.filter((a) => scope === "all" || a.scope === scope);

  return (
    <>
      <PageHeader title="Activity" description="Everything your agent did in this browser. On-chain transactions are kept separate from off-chain actions." />
      <div className="px-4 py-6 md:px-8 md:py-8">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "onchain", "offchain"] as const).map((s) => (
            <button key={s} onClick={() => setScope(s)} aria-pressed={scope === s} className={cn("h-9 rounded-full px-4 text-[13px] font-semibold", scope === s ? "bg-ink text-paper" : "border border-line bg-paper text-muted hover:text-ink")}>
              {s === "all" ? "All" : s === "onchain" ? "On-chain" : "Off-chain"}
            </button>
          ))}
        </div>
        <Panel className="mt-6">
          {!hydrated ? (
            <div className="skeleton m-5 h-24 rounded-[var(--radius-panel)]" />
          ) : items.length === 0 ? (
            <p className="px-5 py-12 text-center text-[14px] text-muted">No activity yet. Run the agent to see its trace here.</p>
          ) : (
            <ul className="divide-y divide-line">{items.map((a) => <Row key={a.id} a={a} />)}</ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function Row({ a }: { a: ActivityEvent }) {
  const Icon = a.scope === "onchain" ? Link2 : Monitor;
  return (
    <li className="grid gap-3 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
      <span className={cn("flex size-9 items-center justify-center rounded-full", a.scope === "onchain" ? "bg-violet/15 text-violet-deep" : "bg-surface")}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-[12px] text-muted">{a.type}</p>
          {a.status === "failed" && <Badge tone="danger">Failed</Badge>}
          {a.scope === "onchain" && a.status === "ok" && <Badge tone="success">Confirmed</Badge>}
        </div>
        <p className="mt-0.5 text-[14px]">{a.provider ? <span className="font-semibold">{a.provider}: </span> : null}{a.message}</p>
        <p className="mt-0.5 text-[12px] text-muted">{new Date(a.at).toLocaleString()}{a.amountAtomic ? ` · ${formatUsdc(a.amountAtomic)}` : ""}</p>
      </div>
      {a.txHash && (
        <a href={explorer.tx(a.txHash)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[12px] font-medium hover:underline">
          {shortHash(a.txHash)} <ArrowUpRight className="size-3" aria-hidden />
        </a>
      )}
    </li>
  );
}
