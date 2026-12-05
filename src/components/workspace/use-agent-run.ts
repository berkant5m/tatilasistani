"use client";

import { useCallback, useLayoutEffect, useReducer, useRef } from "react";
import type { AgentEvent, PaymentEvent, SelectedOffer, StepId, StepStatus } from "@/lib/agent/events";
import type { TripIntent } from "@/lib/agent/intent";
import type { DiscoveredAgent } from "@/lib/discovery/types";
import type { PermissionView } from "@/lib/payments/types";
import type { Quote } from "@/lib/providers/schemas";
import { streamEvents } from "@/lib/client/ndjson";
import { workspace } from "@/lib/client/local-store";
import { buildTrip, type Trip } from "@/lib/trip/trip";
import { formatUsdc } from "@/lib/money";

export type Phase = "idle" | "planning" | "review" | "approving" | "paying" | "paid" | "done" | "error";
export type PaymentStage = "requested" | "authorized" | "submitted" | "settled" | "confirmed" | "failed" | "rejected";

export interface ProviderPayment {
  stage: PaymentStage;
  amountAtomic?: string;
  payTo?: string;
  txHash?: string;
  blockNumber?: string;
  message?: string;
}

export interface RunState {
  phase: Phase;
  request: string;
  steps: Partial<Record<StepId, { status: StepStatus; detail?: string }>>;
  intent: TripIntent | null;
  agents: DiscoveredAgent[];
  source: "registry" | "catalog" | null;
  selected: SelectedOffer[];
  indicativeTotalMinor: number;
  withinBudget: boolean;
  live: { allowed: boolean; mode?: "operator" | "demo" | "public"; reason?: string; demoCode?: string } | null;
  permission: PermissionView | null;
  payments: Record<string, ProviderPayment>;
  quotes: Record<string, { quote: Quote; txHash: string; blockNumber: string; amountAtomic: string }>;
  trace: Array<{ id: number; at: number; text: string; tone: "info" | "ok" | "warn" | "error" | "chain" }>;
  error: string | null;
  trip: Trip | null;
}

const initial: RunState = {
  phase: "idle",
  request: "",
  steps: {},
  intent: null,
  agents: [],
  source: null,
  selected: [],
  indicativeTotalMinor: 0,
  withinBudget: true,
  live: null,
  permission: null,
  payments: {},
  quotes: {},
  trace: [],
  error: null,
  trip: null,
};

type Action =
  | { type: "reset"; request: string; phase: Phase }
  | { type: "phase"; phase: Phase; error?: string | null }
  | { type: "event"; event: AgentEvent }
  | { type: "trip"; trip: Trip }
  | { type: "planned" };

let traceId = 0;
const trace = (s: RunState, text: string, tone: RunState["trace"][number]["tone"] = "info") => [
  ...s.trace,
  { id: ++traceId, at: Date.now(), text, tone },
];

const PAYMENT_STAGE: Record<PaymentEvent["type"], PaymentStage> = {
  "payment.requested": "requested",
  "payment.authorized": "authorized",
  "payment.submitted": "submitted",
  "payment.settled": "settled",
  "payment.confirmed": "confirmed",
  "payment.failed": "failed",
  "payment.rejected": "rejected",
};

function reducer(s: RunState, a: Action): RunState {
  switch (a.type) {
    case "reset":
      return { ...initial, request: a.request, phase: a.phase, trace: [] };
    case "phase":
      return { ...s, phase: a.phase, error: a.error === undefined ? s.error : a.error };
    case "trip":
      return { ...s, trip: a.trip, phase: "done", steps: { ...s.steps, trip: { status: "done", detail: "Saved as trip.md" } }, trace: trace(s, "Trip saved to this browser", "ok") };
    case "event":
      return applyEvent(s, a.event);
    case "planned":
      if (s.phase !== "planning") return s;
      return s.selected.length ? { ...s, phase: "review" } : { ...s, phase: "error", error: s.error ?? "No plan could be produced." };
  }
}

function applyEvent(s: RunState, e: AgentEvent): RunState {
  switch (e.type) {
    case "step":
      return { ...s, steps: { ...s.steps, [e.step]: { status: e.status, detail: e.detail } }, trace: e.detail ? trace(s, e.detail, e.status === "error" ? "error" : "info") : s.trace };
    case "log":
      return { ...s, trace: trace(s, e.message, "warn") };
    case "intent":
      return { ...s, intent: e.intent, trace: trace(s, `Read travel memory (${e.planner} planner)`) };
    case "agents": {
      const live = e.agents.filter((a) => a.status === "registered").length;
      return { ...s, agents: e.agents, source: e.source, trace: trace(s, e.source === "registry" ? `Registry returned ${live}/${e.agents.length} live agents on Monad` : "Using the sample catalog (no registry IDs configured)", e.source === "registry" ? "chain" : "warn") };
    }
    case "offers":
      return { ...s, trace: trace(s, `${e.provider}: ${e.offers.length} sample offers`) };
    case "selection":
      return {
        ...s,
        selected: e.selected,
        indicativeTotalMinor: e.indicativeTotalMinor,
        withinBudget: e.withinBudget,
        trace: trace(s, `${e.selected.filter((x) => x.challenge).length} quote endpoints answered HTTP 402`, "chain"),
      };
    case "live":
      return { ...s, live: { allowed: e.allowed, mode: e.mode, reason: e.reason, demoCode: e.demoCode ?? s.live?.demoCode }, phase: s.phase === "planning" ? "review" : s.phase };
    case "permission":
      return { ...s, permission: e.permission };
    case "quote":
      return {
        ...s,
        quotes: { ...s.quotes, [e.provider]: { quote: e.quote, txHash: e.txHash, blockNumber: e.blockNumber, amountAtomic: s.payments[e.provider]?.amountAtomic ?? "0" } },
        trace: trace(s, `${e.provider}: firm quote received`, "ok"),
      };
    case "error":
      return { ...s, error: e.message, trace: trace(s, e.message, "error") };
    case "done":
      return s;
    default: {
      const pe = e as PaymentEvent;
      const prev = s.payments[pe.provider] ?? { stage: "requested" as const };
      const next: ProviderPayment = { ...prev, stage: PAYMENT_STAGE[pe.type] };
      let text = "";
      let tone: RunState["trace"][number]["tone"] = "info";
      if (pe.type === "payment.requested") {
        next.amountAtomic = pe.amountAtomic;
        next.payTo = pe.payTo;
        text = `${pe.provider}: 402 requires ${formatUsdc(pe.amountAtomic)} — policy check passed`;
      } else if (pe.type === "payment.authorized") text = `${pe.provider}: authorization signed by agent wallet`;
      else if (pe.type === "payment.submitted") text = `${pe.provider}: paid request submitted`;
      else if (pe.type === "payment.settled") {
        next.txHash = pe.txHash;
        text = `${pe.provider}: facilitator settled, verifying receipt`;
        tone = "chain";
      } else if (pe.type === "payment.confirmed") {
        next.txHash = pe.txHash;
        next.blockNumber = pe.blockNumber;
        text = `${pe.provider}: confirmed in block ${pe.blockNumber}`;
        tone = "ok";
      } else {
        next.message = pe.message;
        if ("txHash" in pe && pe.txHash) next.txHash = pe.txHash;
        text = `${pe.provider}: ${pe.message}`;
        tone = "error";
      }
      return { ...s, payments: { ...s.payments, [pe.provider]: next }, trace: trace(s, text, tone) };
    }
  }
}

const newKey = () => crypto.randomUUID().replace(/-/g, "");

export function useAgentRun() {
  const [state, dispatch] = useReducer(reducer, initial);
  const abort = useRef<AbortController | null>(null);
  const keys = useRef<Record<string, string>>({});
  const permissionToken = useRef<string | null>(null);
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  const consume = useCallback(async (url: string, body: unknown) => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const amounts: Record<string, string> = {};
    for await (const event of streamEvents(url, body, controller.signal)) {
      dispatch({ type: "event", event });
      if (event.type === "payment.requested") amounts[event.provider] = event.amountAtomic;
      if (event.type === "payment.confirmed") {
        workspace.log({ scope: "onchain", type: "x402.settlement", provider: event.provider, txHash: event.txHash, message: `Premium quote paid · block ${event.blockNumber}`, status: "ok", amountAtomic: amounts[event.provider] });
      }
      if (event.type === "payment.failed") {
        workspace.log({ scope: event.txHash ? "onchain" : "offchain", type: "x402.failed", provider: event.provider, txHash: event.txHash, message: event.message, status: "failed" });
      }
    }
  }, []);

  const plan = useCallback(
    async (request: string) => {
      if (stateRef.current.phase === "planning" || stateRef.current.phase === "paying") return;
      keys.current = {};
      dispatch({ type: "reset", request, phase: "planning" });
      try {
        await consume("/api/agent/plan", { request, profile: workspace.get().profile });
        workspace.log({ scope: "offchain", type: "agent.plan", message: `Planned: “${request.slice(0, 80)}”`, status: "ok" });
        dispatch({ type: "planned" });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        dispatch({ type: "phase", phase: "error", error: (e as Error).message });
      }
    },
    [consume],
  );

  const approveAndPay = useCallback(async () => {
    const s = stateRef.current;
    if (s.phase !== "review" || !s.live?.allowed) return;
    const payable = s.selected.filter((x) => x.agentId && x.challenge);
    if (!payable.length) return;
    dispatch({ type: "phase", phase: "approving", error: null });
    try {
      let permission = s.permission;
      if (!permission || permission.revokedAt || permission.expiresAt < Date.now()) {
        const res = await fetch("/api/permissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve", endpoints: payable.map((x) => x.quoteUrl) }),
        });
        const data = (await res.json()) as { permission?: PermissionView; token?: string; message?: string };
        if (!res.ok || !data.permission) throw new Error(data.message ?? "Approval failed");
        permission = data.permission;
        permissionToken.current = data.token ?? null;
        dispatch({ type: "event", event: { type: "permission", permission } });
        workspace.log({ scope: "offchain", type: "permission.approved", message: `Approved ${formatUsdc(permission.capAtomic)} service budget for 10 minutes`, status: "ok" });
      }
      dispatch({ type: "event", event: { type: "step", step: "approval", status: "done", detail: "Service-access budget approved" } });
      dispatch({ type: "phase", phase: "paying" });
      const purchases = payable
        .filter((x) => !stateRef.current.quotes[x.agentSlug])
        .map((x) => ({
          provider: x.agentSlug,
          agentId: x.agentId!,
          url: x.quoteUrl,
          idempotencyKey: (keys.current[x.agentSlug] ??= newKey()),
        }));
      await consume("/api/payments", { permissionId: permission.id, permissionToken: permissionToken.current ?? undefined, purchases });
      dispatch({ type: "phase", phase: "paid" });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      dispatch({ type: "phase", phase: "review", error: (e as Error).message });
    }
  }, [consume]);

  const finish = useCallback(() => {
    const s = stateRef.current;
    if (!s.intent || !s.selected.length) return;
    dispatch({ type: "event", event: { type: "step", step: "trip", status: "active" } });
    if (s.phase === "review") {
      dispatch({ type: "event", event: { type: "step", step: "approval", status: "skipped", detail: "Continued with indicative prices, no payment" } });
      dispatch({ type: "event", event: { type: "step", step: "payment", status: "skipped" } });
    }
    const trip = buildTrip({ id: `trip_${newKey().slice(0, 12)}`, request: s.request, intent: s.intent, selected: s.selected, quotes: s.quotes, now: new Date() });
    workspace.saveTrip(trip);
    workspace.log({ scope: "offchain", type: "trip.saved", message: `Saved ${trip.title} (${trip.nights} nights)`, status: "ok" });
    dispatch({ type: "trip", trip });
  }, []);

  const cancel = useCallback(() => {
    abort.current?.abort();
    dispatch({ type: "phase", phase: stateRef.current.selected.length ? "review" : "idle" });
  }, []);

  const reset = useCallback(() => {
    abort.current?.abort();
    dispatch({ type: "reset", request: "", phase: "idle" });
  }, []);

  /** Re-reads live access (e.g. after operator unlock) without re-planning. */
  const refreshAccess = useCallback(async () => {
    const res = await fetch("/api/status", { cache: "no-store" });
    const data = (await res.json()) as { access: { allowed: boolean; mode?: "operator" | "public"; reason?: string } };
    dispatch({ type: "event", event: { type: "live", allowed: data.access.allowed, mode: data.access.mode, reason: data.access.reason } });
  }, []);

  return { state, plan, approveAndPay, finish, cancel, reset, refreshAccess };
}
