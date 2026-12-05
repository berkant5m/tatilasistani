"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Check, Minus, RefreshCw } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/workspace/app-shell";
import { DemoCode, OperatorUnlock } from "@/components/workspace/operator-unlock";
import { shortHash } from "@/lib/client/ndjson";
import { workspace } from "@/lib/client/local-store";
import { explorer, IDENTITY_REGISTRY, TEST_USDC } from "@/lib/monad/constants";

interface Status {
  chain: { ok: boolean; chainId?: number; blockNumber?: string; error?: string };
  balances: { buyerUsdc?: string; providerMon?: string };
  addresses: { buyer: string | null; provider: string | null };
  readiness: Record<string, boolean>;
  durableStore: boolean;
  access: { allowed: boolean; mode?: string; reason?: string; missing?: string[] };
  operator: boolean;
  demoCode: string | null;
  agentIds: Record<string, string>;
}

export function SettingsPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const apply = useCallback((isCancelled: () => boolean = () => false) => {
    fetch("/api/status", { cache: "no-store" })
      .then((r) => r.json() as Promise<Status>)
      .then((s) => !isCancelled() && setStatus(s))
      .catch(() => undefined)
      .finally(() => !isCancelled() && setLoading(false));
  }, []);
  useEffect(() => {
    let cancelled = false;
    apply(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [apply]);
  const load = () => {
    setLoading(true);
    apply();
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="Monad Testnet is a public test network: identities and payments are real on-chain records, but tokens have no monetary value."
        actions={<Button variant="secondary" onClick={load} loading={loading}>{!loading && <RefreshCw className="size-4" aria-hidden />} Refresh</Button>}
      />
      <div className="grid gap-6 px-4 py-6 md:px-8 md:py-8 xl:grid-cols-2">
        <Panel className="p-5 md:p-6">
          <h2 className="text-[16px] font-semibold">Network</h2>
          {!status ? <div className="skeleton mt-4 h-28 rounded-[var(--radius-panel)]" /> : (
            <dl className="mt-4 space-y-3 text-[13px]">
              <KV k="RPC" v={status.chain.ok ? <Badge tone="success" dot>Connected · chain {status.chain.chainId}</Badge> : <Badge tone="danger">Unavailable</Badge>} />
              <KV k="Latest block" v={status.chain.blockNumber ?? "—"} />
              <KV k="Identity registry" v={<Ext href={explorer.address(IDENTITY_REGISTRY)}>{shortHash(IDENTITY_REGISTRY, 4)}</Ext>} />
              <KV k="Payment asset" v={<Ext href={explorer.address(TEST_USDC)}>test USDC · {shortHash(TEST_USDC, 4)}</Ext>} />
              <KV k="Registered agents" v={Object.keys(status.agentIds).length ? Object.entries(status.agentIds).map(([s, id]) => `${s} #${id}`).join(", ") : "None configured (preview)"} />
              {status.chain.error && <p className="text-danger">{status.chain.error}</p>}
            </dl>
          )}
        </Panel>

        <Panel className="p-5 md:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold">Agent wallet &amp; authorization</h2>
            {status && (status.access.allowed ? <Badge tone="live" dot>Live · {status.access.mode}</Badge> : <Badge tone="sample">Preview</Badge>)}
          </div>
          {!status ? <div className="skeleton mt-4 h-28 rounded-[var(--radius-panel)]" /> : (
            <>
              <dl className="mt-4 space-y-3 text-[13px]">
                <KV k="Wallet type" v="Dedicated server-side testnet signer (app-enforced policy)" />
                <KV k="Agent wallet" v={status.addresses.buyer ? <Ext href={explorer.address(status.addresses.buyer)}>{shortHash(status.addresses.buyer, 4)}</Ext> : "Not configured"} />
                <KV k="Agent balance" v={status.balances.buyerUsdc !== undefined ? `${status.balances.buyerUsdc} test USDC` : "—"} />
                <KV k="Per-call limit" v="0.01 test USDC" />
                <KV k="Per-approval cap" v="up to 0.03 test USDC · expires after 10 min" />
                <KV k="Spend state" v={status.durableStore ? "Durable store" : "In-memory"} />
              </dl>
              <div className="mt-5 rounded-[var(--radius-panel)] bg-surface p-4 text-[13px] leading-[1.55]">
                Revoking an approval stops any further signing immediately. It cannot reverse a payment that was already settled on-chain.
              </div>
              {status.access.reason === "locked" && (
                <div className="mt-5 rounded-[var(--radius-panel)] border border-violet/40 bg-[linear-gradient(140deg,rgb(167_139_250/0.12),transparent_60%)] p-4">
                  <p className="text-[14px] font-semibold">Try it live</p>
                  {status.demoCode ? (
                    <>
                      <p className="mt-1 text-[13px] leading-[1.55] text-muted">Copy the demo code and paste it below. You can run a few real test payments and seal a trip on Monad Testnet.</p>
                      <div className="mt-3"><DemoCode code={status.demoCode} /></div>
                    </>
                  ) : (
                    <p className="mt-1 text-[13px] text-muted">Enter your access code to unlock live payments.</p>
                  )}
                  <div className="mt-4"><OperatorUnlock onUnlocked={load} /></div>
                </div>
              )}
              {(status.operator || status.access.mode === "demo") && (
                <Button variant="secondary" className="mt-5" onClick={async () => { await fetch("/api/operator", { method: "DELETE" }); void load(); }}>
                  Lock live mode
                </Button>
              )}
              {status.access.reason === "not_configured" && (
                <p className="mt-5 text-[13px] text-muted">Live mode needs: {status.access.missing?.join(", ")}. See the README setup guide.</p>
              )}
            </>
          )}
        </Panel>

        <Panel className="p-5 md:p-6">
          <h2 className="text-[16px] font-semibold">Live readiness</h2>
          <ul className="mt-4 space-y-2.5 text-[13px]">
            {status && Object.entries({
              "Registry discovery (AGENT_IDS)": status.readiness.discovery,
              "Paid endpoint recipient": status.readiness.paidEndpoint,
              "Agent signer": status.readiness.buyer,
              "Signed sessions": status.readiness.sessions,
              "Durable spend store": status.readiness.durableStore,
            }).map(([k, ok]) => (
              <li key={k} className="flex items-center gap-2.5">
                <span className={ok ? "flex size-5 items-center justify-center rounded-full bg-success text-paper" : "flex size-5 items-center justify-center rounded-full bg-surface text-muted"}>
                  {ok ? <Check className="size-3" /> : <Minus className="size-3" />}
                </span>
                {k}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2 text-[13px]">
            <Ext href="https://faucet.monad.xyz">MON faucet</Ext>
            <span className="text-line">·</span>
            <Ext href="https://faucet.circle.com">Circle test USDC faucet</Ext>
            <span className="text-line">·</span>
            <Ext href="https://docs.monad.xyz/guides/x402">x402 on Monad</Ext>
          </div>
        </Panel>

        <Panel className="p-5 md:p-6">
          <h2 className="text-[16px] font-semibold">Privacy &amp; local data</h2>
          <p className="mt-3 text-[13px] leading-[1.6] text-muted">
            Your travel memory, trips and activity live only in this browser. Providers receive nights, guests and an offer ID —
            never your memory. Nothing personal is written on-chain; on-chain records that do exist are public and permanent.
          </p>
          <Button
            variant="secondary"
            className="mt-5"
            onClick={() => {
              if (confirm("Delete your travel memory, trips and activity from this browser?")) workspace.reset();
            }}
          >
            Delete local data
          </Button>
        </Panel>
      </div>
    </>
  );
}

function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line pb-3 last:border-0">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
      {children} <ArrowUpRight className="size-3" aria-hidden />
    </a>
  );
}
