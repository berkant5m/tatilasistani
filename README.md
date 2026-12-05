# tatilasistanı

**The future of travel is agentic.** Your memory. Your agent. Your journey.

tatilasistanı connects travelers, their personal AI agents and travel service providers through portable travel memory and an agent network on **Monad**. Service agents have on-chain identities via **ERC-8004**. Their paid endpoints settle through **x402** in test USDC on Monad Testnet.

> Fictional travel providers and offers. Real Monad Testnet identity and payment transactions where marked live. No real bookings, real money or verified commercial partnerships.

## What is live and what is simulated

| Capability | Status |
|---|---|
| Travel memory editor, `traveler.md` import/export | **Live**. Stored in the browser and validated with the schema `tatilasistani/traveler@0.1` |
| Provider manifests (`travel.md`) and ERC-8004 registration files | **Live**. Served from `/api/providers/<slug>/…` |
| Agent identities in the ERC-8004 Identity Registry | **Live on Monad Testnet** once registered (`AGENT_IDS`) |
| Registry-backed discovery: owner, agentURI, agentWallet, reputation client count | **Live** chain reads, then validated metadata resolution |
| HTTP 402 challenge on premium quote endpoints | **Live**. Official `@x402/next` v2 |
| x402 settlement plus independent receipt verification | **Live** in operator sessions. Requires funded wallets |
| Offers, quotes, prices and availability | **Sample data** from fictional providers |
| Planner | **Scripted** (deterministic, labeled in the UI). An LLM planner can be plugged in later |
| Bookings | **None.** Every trip is marked "Sample · Not booked" |

## Architecture

```
Browser (memory, trips, activity: localStorage)
  │  POST /api/agent/plan      NDJSON event stream; never signs anything
  │  POST /api/permissions     approve or revoke a scoped, 10-minute budget
  │  POST /api/payments        pay for already-approved quotes, one at a time
  ▼
Next.js server (Node runtime)
  ├─ discovery   ERC-8004 reads (viem) → registration file → travel.md manifest
  │              (allowlisted origins, no redirects, size and time limits)
  ├─ policy      pure, unit-tested checks run before signing
  ├─ store       atomic reservations plus idempotency (memory now, Redis adapter planned)
  ├─ buyer       @x402/core client and ExactEvmScheme (EIP-3009) using a testnet key
  └─ verify      receipt status plus a USDC Transfer(buyer → agentWallet, amount) log
Provider APIs (same deployment, fictional)
  └─ /api/providers/<slug>/quote is wrapped by withX402, which settles via the Monad facilitator only on a <400 response
```

### Payment safety model

Each paid quote goes through these steps in order:

1. Make an unpaid request and expect a **real HTTP 402**.
2. Run the **policy check**. The challenge must match the approved permission exactly: x402 v2, `exact` scheme, `eip155:10143`, test USDC, recipient, endpoint and resource, an amount at or below 0.01, the remaining cap, and a timeout window of 300 s or less. Any mismatch is rejected before anything is signed.
3. Check the **payee identity**. The recipient must equal `getAgentWallet(agentId)` in the Identity Registry.
4. Make an **atomic reservation**. This also enforces idempotency, so retrying the same purchase is never signed twice. It also applies a global daily cap of 0.5 test USDC.
5. Sign exactly one requirement with the official SDK, retry the request with the payment header, and decode `PAYMENT-RESPONSE`.
6. **Verify the receipt** on Monad. A timeout is recorded as `unknown`, not as "not paid", and the reservation stays held.

Live payments are limited to **operator sessions**. The operator unlocks with a signed httpOnly cookie, and the secret is sent in a POST body only. Public visitors can browse everything and receive real 402 challenges, but they cannot spend from the shared wallet. Public live mode (`PUBLIC_LIVE_PAYMENTS=true`) also requires a durable store.

## Getting started

Prerequisites: Node.js 22 LTS and npm.

```bash
npm install
cp .env.example .env.local          # optional: preview mode works without any values
npx tsx scripts/generate-wallets.ts # creates testnet keys and secrets in .env.local, prints only addresses
npm run dev
```

Open http://localhost:3000. The workspace is at `/app`.

### Going live on Monad Testnet

1. **Fund the wallets.** The addresses are printed by `generate-wallets`.
   - Provider wallet: get **MON** for registration gas at https://faucet.monad.xyz
   - Buyer agent wallet: get **test USDC** at https://faucet.circle.com (choose Monad Testnet). It needs no MON, because the x402 facilitator pays the gas.
2. **Deploy** to a public HTTPS URL (see below) and set `NEXT_PUBLIC_APP_URL` and `AGENT_METADATA_ORIGIN` to that URL.
3. **Register the agents.** The script first checks that each registration file is publicly reachable, then writes them on-chain:
   ```bash
   npx tsx --env-file=.env.local scripts/register-agents.ts
   ```
   It writes `AGENT_IDS=azure-bay-hotels:<id>,…` to `.env.local`. Copy that value to the hosting environment and redeploy. If the base URL changes, run the script again with `--update` to call `setAgentURI`.
4. **Smoke test** a paid call. This is operator-only and bypasses the approval UI:
   ```bash
   npx tsx --env-file=.env.local scripts/smoke-x402.ts https://<your-domain>
   ```
5. In the app, open **Settings**, enter the operator access code (`OPERATOR_SECRET`), then run the agent.

### Verified network references

These values were checked on 2026-12-05. See [docs/monad-integration-notes.md](docs/monad-integration-notes.md).

| | |
|---|---|
| Chain | Monad Testnet, `eip155:10143` |
| ERC-8004 Identity Registry | `0x8004A818BFB912233c491871b3d84c89A494BD9e` |
| ERC-8004 Reputation Registry | `0x8004B663056A597Dffe9eCcC1965A193B7388713` |
| Test USDC (EIP-712 `USDC` / `2`, 6 decimals) | `0x534b2f3A21130d7a60830c2Df862319e593943A3` |
| x402 facilitator | `https://x402-facilitator.molandak.org` |
| Explorer | https://testnet.monadvision.com |

## Deploying (Vercel)

1. Import the repository into Vercel. The framework is Next.js and the build uses the default `npm run build`.
2. Set these environment variables: `NEXT_PUBLIC_APP_URL`, `AGENT_METADATA_ORIGIN`, `PROVIDER_PAY_TO_ADDRESS`, `BUYER_PRIVATE_KEY`, `SESSION_SECRET`, `OPERATOR_SECRET` and `AGENT_IDS`. Do **not** add `PROVIDER_PRIVATE_KEY`, because it is only needed locally to register agents.
3. To use a custom domain, add it in Vercel → Domains, then create the DNS records Vercel shows at your registrar. Normally that is an `A` record for the apex domain pointing to `76.76.21.21` and a `CNAME` for `www` pointing to `cname.vercel-dns.com`.

## Quality checks

```bash
npm run lint
npx tsc --noEmit
npm test                     # vitest: policy, store, intent, selection, traveler.md
npm run build
npx tsx scripts/demo-flow.ts # drives the golden flow in local Chrome and saves screenshots
```

## Demo script (about 2 minutes)

1. **Landing:** "The future of travel is agentic." Point out the illustrative network flow, then click **Try the demo**.
2. **Memory:** show the structured profile next to the live `traveler.md` preview.
3. **Agent:** run the Mediterranean example. The trace shows memory → **registry discovery on Monad** → offers → real **HTTP 402** challenges.
4. **Approval:** the screen shows the amount, recipient (the on-chain agent wallet), network and expiry. Approve it. Each payment moves through Requested → Authorized → Submitted → Settled → **Confirmed**, with explorer links.
5. **Trip:** show the itinerary, the budget left, and the `trip.md` export with verified receipts and the "no real booking" line.
6. **Network:** open an agent to show its ID, owner, agent wallet, agentURI and manifest.

## Known limitations

- The spend store is in-memory until the Redis adapter lands. That is why live payments are operator-only and should run on a single instance.
- Discovery is a scoped index of configured agent IDs, not a global registry search.
- The planner is deterministic. Reputation is read-only (client count), and no feedback is written yet.
- Monad's docs do not confirm the explorer transaction URL format (`/tx/<hash>`), but it is the standard for that explorer.

## Credits

Photography is used under the Unsplash License. See [public/images/CREDITS.md](public/images/CREDITS.md). The logo and brand belong to tatilasistanı.
