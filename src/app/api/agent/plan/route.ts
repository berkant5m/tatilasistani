import { x402Client, x402HTTPClient } from "@x402/core/client";
import { z } from "zod";
import { serverConfig } from "@/lib/config/server";
import { parseIntent } from "@/lib/agent/intent";
import { selectOffers, type Candidate } from "@/lib/agent/select";
import type { SelectedOffer } from "@/lib/agent/events";
import { discoverAgents } from "@/lib/discovery/discover";
import { fetchJson, safeFetch } from "@/lib/discovery/safe-fetch";
import { clientKey, rateLimit } from "@/lib/http/rate-limit";
import { jsonError, readJson } from "@/lib/http/json";
import { ndjsonResponse } from "@/lib/http/stream";
import { travelerProfileSchema } from "@/lib/memory/traveler";
import { liveAccess } from "@/lib/payments/access";
import { offersResponseSchema } from "@/lib/providers/schemas";
import { formatEur } from "@/lib/money";
import { ensureSession } from "@/lib/session";

const bodySchema = z.object({ request: z.string().trim().min(8).max(600), profile: travelerProfileSchema });

/**
 * Plans a trip from real data: validates memory, discovers registry-backed
 * agents, fetches their offers, selects within budget and observes each quote
 * endpoint's genuine x402 challenge. Never signs or pays anything.
 */
export async function POST(req: Request) {
  if (!rateLimit(`plan:${clientKey(req)}`, 12, 60_000)) return jsonError(429, "rate_limited", "Too many requests. Try again in a minute.");

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await readJson(req));
  } catch {
    return jsonError(400, "invalid_request", "Request or travel memory is invalid.");
  }
  const session = await ensureSession();

  return ndjsonResponse(async (emit) => {
    // 1. Memory — only the minimum is used; full memory is never sent to providers.
    emit({ type: "step", step: "memory", status: "active" });
    const intent = parseIntent(body.request, body.profile);
    emit({ type: "intent", intent, planner: "scripted" });
    emit({ type: "step", step: "memory", status: "done", detail: `${intent.nights} nights · ${intent.guests} guests · budget ${formatEur(intent.budgetMinor)}` });

    // 2. Discovery.
    emit({ type: "step", step: "discover", status: "active" });
    const discovery = await discoverAgents();
    emit({ type: "agents", agents: discovery.agents, source: discovery.source });
    const usable = discovery.agents.filter((a) => a.endpoints && a.status !== "unavailable" && intent.categories.includes(a.category));
    if (usable.length === 0) {
      emit({ type: "step", step: "discover", status: "error", detail: "No reachable agents for the requested services." });
      return;
    }
    emit({
      type: "step",
      step: "discover",
      status: "done",
      detail: `${usable.length} agent${usable.length > 1 ? "s" : ""} ${discovery.source === "registry" ? "resolved from the ERC-8004 registry" : "from the sample catalog"}`,
    });

    // 3. Offers (free endpoint), selection, then unpaid quote request → real 402.
    emit({ type: "step", step: "offers", status: "active" });
    const candidates: Candidate[] = [];
    await Promise.all(
      usable.map(async (agent) => {
        try {
          const offers = offersResponseSchema.parse(await fetchJson(agent.endpoints!.offers));
          if (offers.provider !== agent.slug) throw new Error("Provider mismatch");
          emit({ type: "offers", provider: agent.slug, offers: offers.offers });
          candidates.push(...offers.offers.map((offer) => ({ agentSlug: agent.slug, category: agent.category, offer })));
        } catch (e) {
          const reason = e instanceof z.ZodError ? "invalid offer data" : e instanceof Error ? e.message.slice(0, 120) : "error";
          emit({ type: "log", message: `${agent.name}: offers unavailable (${reason})` });
        }
      }),
    );

    const selection = selectOffers(intent, candidates);
    if (!selection) {
      emit({ type: "step", step: "offers", status: "error", detail: "No offers match the group size." });
      return;
    }

    const probe = new x402HTTPClient(new x402Client());
    const selected: SelectedOffer[] = await Promise.all(
      selection.picks.map(async (pick) => {
        const agent = usable.find((a) => a.slug === pick.agentSlug)!;
        const url = new URL(agent.endpoints!.quote);
        url.search = new URLSearchParams({ offer: pick.offer.id, nights: String(intent.nights), guests: String(intent.guests) }).toString();
        let challenge: SelectedOffer["challenge"] = null;
        try {
          const res = await safeFetch(url.toString(), { headers: { Accept: "application/json" } });
          if (res.status === 402) {
            const required = probe.getPaymentRequiredResponse((h) => res.headers.get(h), await res.json().catch(() => undefined));
            const option = required.accepts[0];
            if (option) challenge = { amountAtomic: option.amount, payTo: option.payTo, network: option.network, asset: option.asset };
          }
        } catch {
          challenge = null;
        }
        return {
          agentSlug: agent.slug,
          agentName: agent.name,
          agentId: agent.chain?.agentId ?? null,
          category: pick.category,
          offer: pick.offer,
          indicativeTotalMinor: pick.totalMinor,
          quoteUrl: url.toString(),
          challenge,
        };
      }),
    );
    emit({ type: "selection", selected, indicativeTotalMinor: selection.totalMinor, withinBudget: selection.withinBudget });
    emit({ type: "step", step: "offers", status: "done", detail: `${candidates.length} sample offers compared` });

    // 4. Hand over to the user for explicit approval.
    const access = liveAccess(session);
    emit(access.allowed ? { type: "live", allowed: true, mode: access.mode } : { type: "live", allowed: false, reason: access.reason, demoCode: serverConfig().demoCode });
    emit({ type: "step", step: "approval", status: "active" });
  });
}
