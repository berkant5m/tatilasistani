"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { ArrowUpRight, BedDouble, CarFront, Check, Copy, RefreshCw, Sailboat, X } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/app-shell";
import type { DiscoveredAgent, DiscoveryResult } from "@/lib/discovery/types";
import { shortHash } from "@/lib/client/ndjson";
import { cn } from "@/lib/cn";
import { explorer } from "@/lib/monad/constants";

const AGENT_TILES = new Set(["azure-bay-hotels", "bluewater-boat", "coastal-transfers"]);
const ICONS = { accommodation: BedDouble, activity: Sailboat, transfer: CarFront } as const;
const FILTERS = ["all", "accommodation", "activity", "transfer"] as const;

export function NetworkExplorer() {
  const [data, setData] = useState<DiscoveryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [selected, setSelected] = useState<DiscoveredAgent | null>(null);

  const apply = useCallback((p: Promise<DiscoveryResult>, isCancelled: () => boolean = () => false) => {
    p.then((d) => !isCancelled() && (setData(d), setError(null)))
      .catch((e: Error) => !isCancelled() && setError(e.message))
      .finally(() => !isCancelled() && setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    apply(fetchAgents(false), () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [apply]);

  const load = (fresh: boolean) => {
    setLoading(true);
    apply(fetchAgents(fresh));
  };

  const agents = data?.agents.filter((a) => filter === "all" || a.category === filter) ?? [];

  return (
    <>
      <PageHeader
        title="Agent network"
        description="Service agents resolved from the ERC-8004 Identity Registry on Monad Testnet. A scoped index of known registrations, not a global search."
        actions={
          <Button variant="secondary" onClick={() => load(true)} loading={loading}>
            {!loading && <RefreshCw className="size-4" aria-hidden />} Refresh from chain
          </Button>
        }
      />
      <div className="px-4 py-6 md:px-8 md:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by service type">
            {FILTERS.map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn("h-9 rounded-full px-4 text-[13px] font-semibold capitalize transition-colors", filter === f ? "bg-ink text-paper" : "border border-line bg-paper text-muted hover:text-ink")}
              >
                {f}
              </button>
            ))}
          </div>
          {data && (
            <p className="text-[13px] text-muted">
              Source: <span className="font-semibold text-ink">{data.source === "registry" ? "ERC-8004 registry · eip155:10143" : "Sample catalog (preview)"}</span>
            </p>
          )}
        </div>

        {error && <p role="alert" className="mt-6 rounded-[var(--radius-panel)] border border-danger/25 bg-danger/5 p-4 text-[14px] text-danger">{error}. The RPC or registry may be unavailable — try again.</p>}

        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {loading && !data
            ? [0, 1, 2].map((i) => <li key={i} className="skeleton h-[248px] rounded-[var(--radius-card)]" />)
            : agents.map((a) => <AgentCard key={a.slug} agent={a} onOpen={() => setSelected(a)} />)}
        </ul>
      </div>
      <AgentSheet agent={selected} onClose={() => setSelected(null)} />
    </>
  );
}

async function fetchAgents(fresh: boolean): Promise<DiscoveryResult> {
  const res = await fetch(`/api/agents${fresh ? "?fresh=1" : ""}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Discovery failed (${res.status})`);
  return (await res.json()) as DiscoveryResult;
}

function StatusBadge({ agent }: { agent: DiscoveredAgent }) {
  if (agent.status === "registered") return <Badge tone="live" dot>On-chain · #{agent.chain?.agentId}</Badge>;
  if (agent.status === "unavailable") return <Badge tone="danger">Unavailable</Badge>;
  return <Badge tone="sample">Sample</Badge>;
}

function AgentCard({ agent, onOpen }: { agent: DiscoveredAgent; onOpen: () => void }) {
  const Icon = ICONS[agent.category];
  return (
    <li>
      <button onClick={onOpen} className="group flex h-full w-full flex-col rounded-[24px] border border-line/80 bg-paper p-6 text-left shadow-[0_1px_2px_rgb(16_16_16/0.04),0_18px_40px_-30px_rgb(16_16_16/0.22)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-violet/40 hover:shadow-[0_24px_50px_-28px_rgb(109_79_216/0.4)]">
        <div className="flex w-full items-start justify-between gap-3">
          {AGENT_TILES.has(agent.slug) ? (
            <Image src={`/brand/agent-${agent.slug}.svg`} alt="" width={48} height={48} className="size-12 rounded-[14px] shadow-[0_8px_20px_-10px_rgb(16_16_16/0.4)] transition-transform duration-300 group-hover:scale-105" />
          ) : (
            <span className="flex size-12 items-center justify-center rounded-[14px] bg-surface transition-colors group-hover:bg-violet/15 group-hover:text-violet-deep">
              <Icon className="size-5" aria-hidden />
            </span>
          )}
          <StatusBadge agent={agent} />
        </div>
        <p className="mt-6 text-[12px] font-medium capitalize text-muted">{agent.category}</p>
        <h2 className="text-[18px] font-semibold tracking-[-0.015em]">{agent.name}</h2>
        <p className="mt-1 text-[13px] leading-[1.5] text-muted">{agent.tagline}</p>
        <dl className="mt-5 grid w-full grid-cols-2 gap-3 border-t border-line pt-4 text-[12px]">
          <div><dt className="text-muted">Owner</dt><dd className="mt-0.5 font-mono">{agent.chain ? shortHash(agent.chain.owner, 4) : "—"}</dd></div>
          <div><dt className="text-muted">Reputation</dt><dd className="mt-0.5">{reputationLabel(agent.chain)}</dd></div>
          <div className="col-span-2"><dt className="text-muted">Capabilities</dt><dd className="mt-1 flex flex-wrap gap-1">{(agent.capabilities.length ? agent.capabilities : ["unknown"]).map((c) => <span key={c} className="rounded-full border border-line px-2 py-0.5 font-mono text-[11px]">{c}</span>)}</dd></div>
        </dl>
        {agent.error && <p className="mt-3 text-[12px] text-danger">{agent.error}</p>}
      </button>
    </li>
  );
}

function AgentSheet({ agent, onClose }: { agent: DiscoveredAgent | null; onClose: () => void }) {
  const [loaded, setLoaded] = useState<{ slug: string; text: string } | null>(null);
  useEffect(() => {
    if (!agent) return;
    let cancelled = false;
    fetch(`/api/providers/${agent.slug}/manifest`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((text) => !cancelled && setLoaded({ slug: agent.slug, text }))
      .catch(() => !cancelled && setLoaded({ slug: agent.slug, text: "Manifest unavailable." }));
    return () => {
      cancelled = true;
    };
  }, [agent]);
  const manifest = agent && loaded?.slug === agent.slug ? loaded.text : null;

  return (
    <Dialog.Root open={!!agent} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] data-[state=open]:animate-[rise-in_0.2s_ease-out]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col overflow-hidden bg-paper shadow-[var(--shadow-lift)] outline-none data-[state=open]:animate-[rise-in_0.3s_cubic-bezier(0.22,1,0.36,1)]">
          {agent && (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-line p-5">
                <div>
                  <StatusBadge agent={agent} />
                  <Dialog.Title className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">{agent.name}</Dialog.Title>
                  <Dialog.Description className="mt-1 text-[13px] text-muted">{agent.provenance}</Dialog.Description>
                </div>
                <Dialog.Close className="flex size-10 items-center justify-center rounded-full hover:bg-surface" aria-label="Close"><X className="size-5" /></Dialog.Close>
              </div>
              <div className="flex-1 space-y-6 overflow-y-auto p-5">
                {agent.chain ? (
                  <dl className="space-y-3 text-[13px]">
                    <Field k="Network" v="Monad Testnet · eip155:10143" />
                    <Field k="Agent ID" v={agent.chain.agentId} copy={agent.chain.agentId} />
                    <Field k="Registry" v={shortHash(agent.chain.registry, 6)} copy={agent.chain.registry} href={explorer.address(agent.chain.registry)} />
                    <Field k="Owner" v={shortHash(agent.chain.owner, 6)} copy={agent.chain.owner} href={explorer.address(agent.chain.owner)} />
                    <Field k="Agent wallet" v={shortHash(agent.chain.agentWallet, 6)} copy={agent.chain.agentWallet} href={explorer.address(agent.chain.agentWallet)} />
                    <Field k="Agent URI" v={agent.chain.agentURI.replace(/^https?:\/\//, "")} copy={agent.chain.agentURI} />
                    <Field k="Payment" v={agent.payment ? `x402 · ${agent.payment.price} ${agent.payment.asset}` : "—"} />
                    <Field k="Trip ratings" v={reputationLabel(agent.chain)} />
                  </dl>
                ) : (
                  <p className="rounded-[var(--radius-panel)] bg-surface p-4 text-[13px] leading-[1.55]">This agent is not registered on-chain in this deployment. It is served from the built-in sample catalog for preview.</p>
                )}
                <div>
                  <p className="text-[13px] font-semibold">travel.md manifest</p>
                  <pre className="mt-2 max-h-[420px] overflow-auto rounded-[var(--radius-panel)] bg-ink p-4 font-mono text-[11.5px] leading-[1.7] whitespace-pre-wrap text-white/80">
                    <code>{manifest ?? "Loading…"}</code>
                  </pre>
                </div>
                <p className="text-[12px] leading-[1.5] text-muted">Registration proves control of this identity, not a business license, real-world identity or service quality.</p>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Ratings come from sealed trips (TripProof → ERC-8004 Reputation Registry). */
function reputationLabel(chain: DiscoveredAgent["chain"]): string {
  if (!chain) return "—";
  const r = chain.reputation;
  if (r && r.count > 0) return `★ ${r.stars.toFixed(1)} · ${r.count} sealed trip${r.count > 1 ? "s" : ""}`;
  return chain.feedbackClients ? `${chain.feedbackClients} reviewers` : "No ratings yet";
}

function Field({ k, v, copy, href }: { k: string; v: string; copy?: string; href?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
      <dt className="text-muted">{k}</dt>
      <dd className="flex min-w-0 items-center gap-1.5">
        {href ? <a href={href} target="_blank" rel="noreferrer" className="truncate font-mono font-medium hover:underline">{v}</a> : <span className="truncate font-mono font-medium">{v}</span>}
        {href && <ArrowUpRight className="size-3 shrink-0 text-muted" aria-hidden />}
        {copy && (
          <button
            aria-label={`Copy ${k}`}
            onClick={async () => {
              await navigator.clipboard.writeText(copy);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
            className="flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-surface"
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          </button>
        )}
      </dd>
    </div>
  );
}
