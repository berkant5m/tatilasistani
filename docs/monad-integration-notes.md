# Monad Testnet / ERC-8004 / x402 research (2026-12-05)

Verification legend: [DOCS] = read from official page; [ONCHAIN] = verified live via https://testnet-rpc.monad.xyz today; [NPM] = npm registry / tarball inspection.

## 1. Monad Testnet

Source: https://docs.monad.xyz/developer-essentials/testnet (.md variant fetched)

- Chain ID: 10143 (hex 0x279f) [DOCS + ONCHAIN eth_chainId=0x279f]
- Native currency: MON (18 decimals). Network name "Monad Testnet".
- WARNING in docs: testnet was reset from genesis on 2025-12-16 (v0.12.5). Current version v0.16.7 / revision MONAD_TEN.
- Public RPCs (same page):
  - https://testnet-rpc.monad.xyz  (wss://testnet-rpc.monad.xyz) - Monad Foundation, 20 rps, batch 100/req, 5 batches/s, archive yes  <- recommended
  - https://rpc-testnet.monadinfra.com (wss://rpc-testnet.monadinfra.com) - Monad Foundation, 20 rps, same batch limits, archive yes
  - https://rpc.ankr.com/monad_testnet - Ankr, 300 req/10s & 12000 req/10min, batch 100, no archive, debug_* disallowed
- Explorers (https://docs.monad.xyz/tooling-and-infra/block-explorers):
  - MonadVision: https://testnet.monadvision.com  (docs use `https://testnet.monadvision.com/address/<addr>`)
  - Monadscan: https://testnet.monadscan.com
  - Mainnet: https://monadvision.com , https://monadscan.com
  - Address URL format [DOCS]: `<base>/address/0x...`. Tx URL format `<base>/tx/0x<hash>` is standard for both (Blockvision/Etherscan) but NOT shown in docs I read -> UNCONFIRMED from official docs (curl returns 403 to bots, so not testable).
  - GOTCHA: viem 2.58.10 `monadTestnet` chain def points blockExplorers to https://testnet.monadexplorer.com (outdated vs docs). Override explorer URLs yourself. viem def also: id 10143, blockTime 300, rpc https://testnet-rpc.monad.xyz, multicall3 0xcA11bde05977b3631167028862bE2a173976CA11.
- Faucets:
  - MON gas: https://faucet.monad.xyz (listed in testnet page). Eligibility requirements: UNCONFIRMED (site behind Vercel bot checkpoint; no eligibility text in official docs I fetched).
  - Test USDC: https://faucet.circle.com -> select USDC + Monad Testnet; 1 USDC per request; limit one request per (stablecoin, testnet) pair every 2 hours (x402 guide).
- Timing (https://docs.monad.xyz/developer-essentials/summary): block time 300 ms (viem also blockTime 300); speculative finality after 1 block (300ms, "Voted"); finality after 2 blocks (600 ms), cannot be reorged after. Chain-id/latest fine for receipt wait; use `finalized` tag for hard finality.
- RPC quirks (https://docs.monad.xyz/reference/rpc-limits): eth_sendRawTransaction may not reject nonce-gap / insufficient-balance txs immediately; `eth_getTransactionByHash` returns null for pending txs (only included txs); `eth_sendRawTransactionSync` supported; `eth_maxPriorityFeePerGas` hardcoded 2 gwei. -> poll `eth_getTransactionReceipt` (waitForTransactionReceipt with short pollingInterval ~300-500ms), treat null as "not yet".
- Canonical testnet contracts (testnet page): Multicall3 0xcA11bde05977b3631167028862bE2a173976CA11; Permit2 0x000000000022d473030f116ddee9f6b43ac78ba3; WMON 0xFb8bf4c1CC7a94c73D209a149eA2AbEa852BC541; x402 ExactPermit2Proxy 0x402085c248EeA27D92E8b30b2C58ed07f9E20001; x402 UptoPermit2Proxy 0x4020A4f3b7b90ccA423B9fabCc0CE57C6C240002 (ExactPermit2Proxy code confirmed on testnet [ONCHAIN]).

## 2. ERC-8004 on Monad Testnet

Sources: https://docs.monad.xyz/guides/erc-8004 ; https://eips.ethereum.org/EIPS/eip-8004 (status: Draft); contracts repo https://github.com/erc-8004/erc-8004-contracts (README, contracts/, abis/).

### SURPRISE: Monad guide lists MAINNET addresses only
The Monad guide "Contract Addresses" (Identity 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432, Reputation 0x8004BAa17C55a88189AE136b182e5fdA19dE9b63, link monadvision.com) are MAINNET (eip155:143). `eth_getCode` on those at the testnet RPC returns 0x (NOT deployed on testnet).

### Testnet (eip155:10143) addresses - from erc-8004-contracts README "Monad Testnet" section
https://github.com/erc-8004/erc-8004-contracts/blob/master/README.md
- IdentityRegistry:   0x8004A818BFB912233c491871b3d84c89A494BD9e
- ReputationRegistry: 0x8004B663056A597Dffe9eCcC1965A193B7388713
- ValidationRegistry: not deployed/"coming soon" (guide); ignore.
[ONCHAIN] Both have proxy bytecode on testnet. Identity name()="AgentIdentity", getVersion()="2.0.0"; Reputation getVersion()="2.0.0". (Same addresses as Ethereum/Base Sepolia vanity deployments.) Contracts are UUPS upgradeable proxies (ABI of impl is what applies).
- agentRegistry string for registration file: `eip155:10143:0x8004A818BFB912233c491871b3d84c89A494BD9e`

### ABI
Full ABIs published: https://github.com/erc-8004/erc-8004-contracts/tree/master/abis (IdentityRegistry.json, ReputationRegistry.json, ValidationRegistry.json); raw: https://raw.githubusercontent.com/erc-8004/erc-8004-contracts/master/abis/IdentityRegistry.json . No separate "minimal ABI"; derive from below (extracted from the ABI JSON + contracts/IdentityRegistryUpgradeable.sol).

### IdentityRegistry (ERC-721 "AgentIdentity"/"AGENT" + URIStorage)
```solidity
struct MetadataEntry { string metadataKey; bytes metadataValue; }

function register() external returns (uint256 agentId);                                   // agentURI set later via setAgentURI
function register(string agentURI) external returns (uint256 agentId);
function register(string agentURI, MetadataEntry[] metadata) external returns (uint256 agentId);

function setAgentURI(uint256 agentId, string newURI) external;      // owner/approved only; emits URIUpdated
function setMetadata(uint256 agentId, string metadataKey, bytes metadataValue) external; // key "agentWallet" reserved -> revert "reserved key"
function getMetadata(uint256 agentId, string metadataKey) external view returns (bytes);
function getAgentWallet(uint256 agentId) external view returns (address);
function setAgentWallet(uint256 agentId, address newWallet, uint256 deadline, bytes signature) external; // EIP-712 / ERC-1271, deadline <= now+5min
function unsetAgentWallet(uint256 agentId) external;

function ownerOf(uint256 tokenId) external view returns (address);
function tokenURI(uint256 tokenId) external view returns (string);   // = agentURI
function balanceOf(address owner) external view returns (uint256);
function name() view returns (string); function symbol() view returns (string); function getVersion() pure returns (string);
// standard ERC-721: approve/getApproved/setApprovalForAll/isApprovedForAll/transferFrom/safeTransferFrom x2/supportsInterface

event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
event MetadataSet(uint256 indexed agentId, string indexed indexedMetadataKey, string metadataKey, bytes metadataValue);
event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy);
event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);   // ERC-721 mint
```
- register() emits (in order): Transfer(mint), Registered, MetadataSet("agentWallet"), then one MetadataSet per extra entry. Parse agentId from `Registered` (topic1) or Transfer topic3 of the receipt. In viem: `parseEventLogs({abi, logs: receipt.logs, eventName: "Registered"})[0].args.agentId`.
- agentId is assigned from a counter `_lastId++` (source: starts at 0 unless initialized otherwise) -> id 0 is possible; don't treat 0 as "falsy/unregistered".
- agentWallet defaults to msg.sender; cleared on transfer.
- Registration is permissionless, no fee (no payable) - gas only.
- Minimal viem human-readable ABI:
```ts
const identityAbi = [
 "function register() returns (uint256)",
 "function register(string agentURI) returns (uint256)",
 "function register(string agentURI, (string metadataKey, bytes metadataValue)[] metadata) returns (uint256)",
 "function setAgentURI(uint256 agentId, string newURI)",
 "function setMetadata(uint256 agentId, string metadataKey, bytes metadataValue)",
 "function getMetadata(uint256 agentId, string metadataKey) view returns (bytes)",
 "function getAgentWallet(uint256 agentId) view returns (address)",
 "function ownerOf(uint256 tokenId) view returns (address)",
 "function tokenURI(uint256 tokenId) view returns (string)",
 "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
 "event MetadataSet(uint256 indexed agentId, string indexed indexedMetadataKey, string metadataKey, bytes metadataValue)",
 "event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy)",
] as const; // wrap with parseAbi() from viem
```

### ReputationRegistry (testnet 0x8004B663056A597Dffe9eCcC1965A193B7388713)
```solidity
function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash) external;
   // reverts "Self-feedback not allowed" if msg.sender is owner/approved of agentId; valueDecimals<=18
function revokeFeedback(uint256 agentId, uint64 feedbackIndex) external;
function appendResponse(uint256 agentId, address clientAddress, uint64 feedbackIndex, string responseURI, bytes32 responseHash) external;
function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals); // clientAddresses required non-empty
function readFeedback(uint256 agentId, address clientAddress, uint64 feedbackIndex) view returns (int128 value, uint8 valueDecimals, string tag1, string tag2, bool isRevoked); // index starts at 1
function readAllFeedback(uint256 agentId, address[] clientAddresses, string tag1, string tag2, bool includeRevoked) view returns (address[] clients, uint64[] feedbackIndexes, int128[] values, uint8[] valueDecimals, string[] tag1s, string[] tag2s, bool[] revokedStatuses);
function getClients(uint256 agentId) view returns (address[]);
function getLastIndex(uint256 agentId, address clientAddress) view returns (uint64);
function getIdentityRegistry() view returns (address);
event NewFeedback(uint256 indexed agentId, address indexed clientAddress, uint64 feedbackIndex, int128 value, uint8 valueDecimals, string indexed indexedTag1, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash);
```
(NewFeedback indexed flags verified from abis/ReputationRegistry.json: agentId, clientAddress, indexedTag1 are indexed.)

### Agent registration file (agentURI target) - EIP-8004 spec
Source: https://eips.ethereum.org/EIPS/eip-8004#agent-uri-and-agent-registration-file (raw: https://raw.githubusercontent.com/ethereum/ERCs/master/ERCS/erc-8004.md)
- agentURI MAY be `ipfs://`, `https://`, or `data:application/json;base64,...` (fully on-chain).
- Spec text: "The registration file MUST have the following structure"; `type, name, description, image` "SHOULD ensure compatibility with ERC-721 apps"; endpoints `version` is a SHOULD; "Agents SHOULD have at least one registration ... and all fields in the registration are mandatory" (i.e., both agentId and agentRegistry inside each registrations[] item); `supportedTrust` OPTIONAL (absent/empty => discovery only). `x402Support` boolean, `active` boolean (shown in the spec's structure; spec doesn't state them optional explicitly -> include both).
- Spec shape (verbatim):
```jsonc
{
  "type": "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  "name": "myAgentName",
  "description": "A natural language description of the Agent, which MAY include what it does, how it works, pricing, and interaction methods",
  "image": "https://example.com/agentimage.png",
  "services": [
   { "name": "web", "endpoint": "https://web.agentxyz.com/" },
   { "name": "A2A", "endpoint": "https://agent.example/.well-known/agent-card.json", "version": "0.3.0" },
   { "name": "MCP", "endpoint": "https://mcp.agent.eth/", "version": "2025-06-18" },
   { "name": "OASF", "endpoint": "ipfs://{cid}", "version": "0.8", "skills": [], "domains": [] },
   { "name": "ENS", "endpoint": "vitalik.eth", "version": "v1" },
   { "name": "DID", "endpoint": "did:method:foobar", "version": "v1" },
   { "name": "email", "endpoint": "mail@myagent.com" }
  ],
  "x402Support": false,
  "active": true,
  "registrations": [
    { "agentId": 22, "agentRegistry": "{namespace}:{chainId}:{identityRegistry}" }
  ],
  "supportedTrust": ["reputation", "crypto-economic", "tee-attestation"]
}
```
- Minimal valid example for Monad testnet (my instantiation; agentId is only known after registering -> register with a URI then `setAgentURI` after learning id, OR register() with no URI first, OR omit/patch `registrations` in a second tx. Chicken-and-egg: file served over https can be updated without a tx if the app serves it dynamically at /agents/<slug>.json after id is known; in that case first call register(agentURI) with URL, then store id and serve it in the file):
```json
{
  "type": "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  "name": "Example Agent",
  "description": "What the agent does, how to call it, pricing.",
  "image": "https://example.com/agent.png",
  "services": [{ "name": "web", "endpoint": "https://example.com/" }],
  "x402Support": true,
  "active": true,
  "registrations": [
    { "agentId": 0, "agentRegistry": "eip155:10143:0x8004A818BFB912233c491871b3d84c89A494BD9e" }
  ],
  "supportedTrust": ["reputation"]
}
```
- Optional domain verification: serve `https://{endpoint-domain}/.well-known/agent-registration.json` containing a matching registrations entry (spec "Endpoint Domain Verification").
- Explorers/indexers on Monad guide: 8004scan.io, agentscan.info, 8004agents.ai; SDK https://sdk.ag0.xyz/ (agent0). Best practices: https://github.com/erc-8004/best-practices

## 3. x402 on Monad
Source: https://docs.monad.xyz/guides/x402 (.md fetched in full). Protocol docs: https://docs.x402.org/ . Repo moved: https://github.com/x402-foundation/x402 (coinbase/x402 URL still resolves; npm package `repository` = x402-foundation/x402).

### Packages (npm view, 2026-12-05) [NPM]
| pkg | latest | notes |
|---|---|---|
| @x402/core | 2.33.0 | dep zod ^4.6.6; subpaths ./client ./server ./http ./types ./facilitator ./utils ./schemas |
| @x402/evm | 2.33.0 | regular dependencies (not peers): viem ^2.48.11, zod ^4.6.6, @x402/core ~2.33.0 (verified in package.json) |
| @x402/fetch | 2.33.0 | dep @x402/core ~2.33.0 |
| @x402/next | 2.33.0 | peerDependencies: next >=16.4.6 (REQUIRED, so Next 16.x only), @x402/paywall ^2.33.0 (optional via peerDependenciesMeta); deps @x402/core ~2.33.0, @x402/extensions ~2.33.0 |
| @x402/paywall | 2.33.0 | peers react ^19, react-dom ^19 (only for built-in paywall UI) |
| @x402/extensions 2.33.0, @x402/express 2.33.0, @x402/svm 2.33.0, @x402/axios 2.32.0 | | not needed |
Keep all @x402/* on the same minor (~2.33.0). Guide requires `@x402/evm >= 2.22.0`; guide install: `npm install @x402/core @x402/evm @x402/fetch @x402/next`.
No peer dep on a specific viem beyond ^2.48.11. Package `engines`: none declared; Next 16.5.0 requires Node >=20.9.0.

### Facilitator
- URL: https://x402-facilitator.molandak.org  (x402 v2 only). [ONCHAIN/HTTP] GET /supported live today: kinds exact/upto/batch-settlement for eip155:143 and eip155:10143; signer 0x95d181c4f8778AD81a5B9764446Cb1985ee4304C; upto extra.facilitatorAddress 0x95d181c4f8778ad81a5b9764446cb1985ee4304c.
- Endpoints: GET /supported, POST /verify, POST /settle (facilitator pays gas). Status 412 PRECONDITION_FAILED = Permit2 allowance missing.
- Schemes: `exact` (EIP-3009 transferWithAuthorization; recommended for USDC) and `upto` (Permit2). Use exact.

### Testnet USDC [DOCS + ONCHAIN]
- Address: 0x534b2f3A21130d7a60830c2Df862319e593943A3 (eip155:10143). On-chain: name()="USDC", symbol()="USDC", version()="2", decimals()=6. (Mainnet eip155:143 USDC 0x754704Bc059F8C67012fEd69BC8A327a5aafb603.)
- EIP-712 domain: { name: "USDC", version: "2", chainId: 10143, verifyingContract: 0x534b...43A3 } (guide: "Monad USDC uses 'USDC' (not 'USD Coin')").

### Custom asset / price config (guide) vs. SURPRISE
- Guide says testnet USDC "is not in @x402/evm's built-in asset table" and shows a registerMoneyParser workaround. STALE for current versions: I inspected @x402/evm 2.33.0 dist (chunk-LZDPK766.mjs) and it contains built-in `"eip155:10143": [{asset: 0x534b2f3A21130d7a60830c2Df862319e593943A3, name:"USDC", version:"2", decimals:6, symbol:"USDC"}]` (comment "Monad testnet USDC"). Built in from @x402/evm 2.28.0 (absent in 2.22.0-2.27.0, present 2.28.0, 2.30.0, 2.33.0). x402 docs table confirms: https://docs.x402.org/core-concepts/network-and-token-support (Monad Testnet eip155:10143, EIP-3009, 6 decimals). So with 2.33.0 `price: "$0.001"` works with plain `new ExactEvmScheme()`; the money parser is only a fallback (registerMoneyParser still exists in 2.33.0). Safe approach: keep the parser (harmless) or pin >=2.28.0 and drop it. Also can bypass dollar strings with explicit price object `{amount:"1000", asset:"0x534b...", extra:{name:"USDC",version:"2"}}` (AssetAmount form; UNCONFIRMED from docs, type check before using).

### Guide server example (verbatim; src/app/api/premium/route.ts)
NOTE guide bugs: uses `NextRequest` without importing it; `resource` field points to localhost - drop/relative.
```ts
import { NextResponse } from "next/server";
import { withX402, type RouteConfig } from "@x402/next";
import { x402ResourceServer, HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import type { Network } from "@x402/core/types";

// Monad Testnet configuration
const MONAD_NETWORK: Network = "eip155:10143";
const MONAD_USDC_TESTNET = "0x534b2f3A21130d7a60830c2Df862319e593943A3";

// Monad Facilitator URL
const FACILITATOR_URL = "https://x402-facilitator.molandak.org"; 

if (!process.env.PAY_TO_ADDRESS) {
  throw new Error("PAY_TO_ADDRESS environment variable is required");
}
const PAY_TO = process.env.PAY_TO_ADDRESS;

// Create facilitator client for Monad
const facilitatorClient = new HTTPFacilitatorClient({ url: FACILITATOR_URL });

// Create and configure x402 resource server
const server = new x402ResourceServer(facilitatorClient);

// Monad testnet USDC is not in @x402/evm's built-in asset table, so register
// it here. Mainnet (eip155:143) is built in since 2.22.0 and needs no parser.
const monadScheme = new ExactEvmScheme();
monadScheme.registerMoneyParser(async (amount: number, network: string) => {
  if (network === MONAD_NETWORK) {
    // Convert decimal amount to USDC smallest units (6 decimals).
    // `Math.floor(amount * 1_000_000)` is safe up to ~9 billion USDC
    // (~9 quadrillion atomic units) — bounded by JS Number's 2^53 precision.
    // For tokens with 18 decimals or very large balances, use `BigInt` to avoid
    // precision loss, e.g.:
    //   BigInt(Math.round(amount * 1e6)).toString()   // USDC, 6 decimals
    //   (BigInt(Math.round(amount * 1e9)) * 1_000_000_000n).toString()  // 18d, ≤9 fractional digits
    const tokenAmount = Math.floor(amount * 1_000_000).toString();
    return {
      amount: tokenAmount,
      asset: MONAD_USDC_TESTNET, // Raw address for EIP-712 verifyingContract
      extra: {
        name: "USDC",
        version: "2",
      },
    };
  }
  return null; // Use default parser for other networks
});

// Register Monad network with custom scheme
server.register(MONAD_NETWORK, monadScheme);

// Route configuration
const routeConfig: RouteConfig = {
  accepts: {
    scheme: "exact",
    network: MONAD_NETWORK,
    payTo: PAY_TO,
    price: "$0.001",
  },
  resource: "http://localhost:3000/api/premium", // Use relative path to avoid host mismatch
};

// Handler that returns full article content
async function handler(request: NextRequest) {
  return NextResponse.json({
    content: "Return premium content",
    unlockedAt: new Date().toISOString(),
  });
}

// Export GET method wrapped with x402 payment protection
export const GET = withX402(handler, routeConfig, server);
```

### @x402/next API (from 2.33.0 README + d.ts) [NPM]
- `withX402(routeHandler, routes, server, paywallConfig?, paywall?, syncFacilitatorOnStart = true)` - recommended for API routes: settles ONLY after handler returns status < 400. `routes` = bare RouteConfig (static) or map keyed by path pattern (`"/api/users/[id]"`; wrong key => handler runs UNPROTECTED with a one-time warning). Handler type `(req: NextRequest) => Promise<NextResponse>`.
- `paymentProxy(routes: RoutesConfig, server, paywallConfig?, paywall?, syncFacilitatorOnStart?)` - Next 16 `proxy.ts` (formerly middleware.ts; README example `export const proxy = paymentProxy(...)` + `export const config = { matcher: [...] }`). Charges even if the downstream API route fails -> prefer withX402 for APIs, proxy for pages.
- `x402ResourceServer` is also re-exported from @x402/next. RouteConfig: `{ accepts: {scheme:"exact", price:"$0.01", network, payTo, maxTimeoutSeconds?} | [...], description?, resource? }`.
- `setSettlementOverrides(res, {amount:"50%"})` for upto partial settlement.
- Runtime: implementation uses Node `Buffer` and `arrayBuffer()` -> use Node.js runtime (default for route handlers and Next 16 proxy.ts); do NOT set `export const runtime = "edge"`. UNCONFIRMED by docs explicitly; inferred from source.
- Successful settled response gets header `PAYMENT-RESPONSE`, and Cache-Control made private. 402 responses carry `PAYMENT-REQUIRED` header (base64 JSON). Client sends `PAYMENT-SIGNATURE`.
- Env: SYNC on start calls facilitator /supported at cold start; a facilitator outage can surface as errors on first request (syncFacilitatorOnStart=false to skip - semantics UNCONFIRMED).

### Guide client example (verbatim core; src/app/page.tsx, browser/wagmi)
NOTE guide bugs: uses setError/setIsLoading that are never declared (only `status`/`message` state); `wrapFetchWithPayment` + `new x402Client().register(...)` pattern is the API.
```tsx
"use client";
import { useState, useCallback, useEffect } from "react";
import { useAccount, useWalletClient } from "wagmi";
import { wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { x402Client } from "@x402/core/client";

const x402Config = {
  chainId: "eip155:10143" as const,
  usdcAddress: "0x534b2f3A21130d7a60830c2Df862319e593943A3", // MONAD USDC TESTNET
  facilitator: "https://x402-facilitator.molandak.org", // MONAD FACILITATOR URL
  price: "0.001", // USDC
};
// ...inside handler:
      // Create EVM signer compatible with x402 ClientEvmSigner interface
      const evmSigner = {
        address: address as `0x${string}`,
        signTypedData: async (message: {
          domain: Record<string, unknown>;
          types: Record<string, unknown>;
          primaryType: string;
          message: Record<string, unknown>;
        }) => {
          return walletClient.signTypedData({
            domain: message.domain as Parameters<typeof walletClient.signTypedData>[0]["domain"],
            types: message.types as Parameters<typeof walletClient.signTypedData>[0]["types"],
            primaryType: message.primaryType,
            message: message.message,
          });
        },
      };
      // Create the Exact EVM scheme for signing
      const exactScheme = new ExactEvmScheme(evmSigner);
      // Create x402 client and register the scheme
      const client = new x402Client()
        .register(x402Config.chainId, exactScheme);
      // Wrap fetch with x402 payment capability
      const paymentFetch = wrapFetchWithPayment(fetch, client);
      // Make request to protected endpoint
      const response = await paymentFetch("/api/premium", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        // Try to parse x402 payment-required header for detailed error
        const paymentHeader = response.headers.get("payment-required");
        if (paymentHeader && response.status === 402) {
          const paymentData = JSON.parse(atob(paymentHeader));   // error: "insufficient_funds" | "unexpected_error" | ...
        }
      }
      const data = await response.json();
```

### Server-side / agent-script client with a viem account (x402 docs quickstart-for-buyers; https://docs.x402.org/getting-started/quickstart-for-buyers)
```typescript
import { wrapFetchWithPayment, x402HTTPClient } from "@x402/fetch";
import { x402Client } from "@x402/core/client";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";

const signer = privateKeyToAccount(process.env.EVM_PRIVATE_KEY as `0x${string}`);
const client = new x402Client();
client.register("eip155:*", new ExactEvmScheme(signer));   // or "eip155:10143"
const fetchWithPayment = wrapFetchWithPayment(fetch, client);
const httpClient = new x402HTTPClient(client);
const response = await fetchWithPayment("https://api.example.com/paid-endpoint", { method: "GET" });
const result = await httpClient.processResponse(response);
console.log("Response:", result.body);
if (result.paymentStatus === "settled") console.log("Payment settled:", result.header);
else if (result.paymentStatus === "settle_failed") console.error("Settlement failed:", result.header);
```
Helper alternative (@x402/evm/exact/client, d.ts verified): `registerExactEvmScheme(client: x402Client, { signer: account }): x402Client` registers V2 "eip155:*" (and V1 networks). Also `x402Client.fromConfig({schemes:[{network, client}]})` and `wrapFetchWithPaymentFromConfig(fetch, {schemes:[{network:"eip155:*", client:new ExactEvmScheme(account)}]})`. A raw viem `privateKeyToAccount` works as the signer (needs address + signTypedData); `toClientEvmSigner(account)` from @x402/evm also exists. wagmi/viem WalletClient needs the adapter object shown in the guide (account.address + signTypedData wrapper).

### Settlement result header -> tx hash
- Response header name: `PAYMENT-RESPONSE` (base64-encoded JSON `SettleResponse`); legacy `X-PAYMENT-RESPONSE` also read by client lib. Source: @x402/fetch README + @x402/core code.
- Decode: `import { decodePaymentResponseHeader } from "@x402/fetch";` -> 
```ts
const h = response.headers.get("PAYMENT-RESPONSE");
if (h) { const s = decodePaymentResponseHeader(h); /* s.transaction is the tx hash */ }
```
- SettleResponse type [NPM d.ts]: `{ success: boolean; errorReason?: string; errorMessage?: string; payer?: string; transaction: string; network: Network; amount?: string; extensions?; extensionResponses?; extra? }`. tx hash = `transaction`. Explorer link: `https://testnet.monadvision.com/tx/${transaction}` (format UNCONFIRMED in docs, see section 1).
- In a browser, custom response headers are readable same-origin; fine for /api routes on the same app. Facilitator /settle returns `{ success, transaction, errorReason }` (guide).
- Also `new x402HTTPClient(client).getPaymentSettleResponse(name => response.headers.get(name))` (d.ts verified).

### Gotchas
1. Facilitator supports only x402 v2 (use @x402/* 2.x, not legacy `x402`, `x402-next`, `x402-fetch`).
2. @x402/next needs next >= 16.4.6 (current latest 16.5.0). Next 15 is unsupported by this peer range.
3. Use `withX402` for API routes (settle-after-success); proxy.ts only for pages.
4. Guide's `resource` URL is localhost; omit or use real https URL in production (Vercel host mismatch).
5. @x402/evm 2.9.0-2.11.0 reference an undeployed upto proxy; irrelevant if using `exact` on 2.33.0.
6. Facilitator needs the payer to hold USDC (Circle faucet) but NOT MON (gasless EIP-3009; facilitator pays gas). Payee needs no gas.
7. maxTimeoutSeconds default/validity: facilitator verify example uses validAfter now-60s, validBefore now+900s.
8. Docs link in guide to `https://docs.monad.xyz/guides/x402-guide` is stale; real page /guides/x402.
9. Guide's code samples are not compile-clean (see notes) - don't copy blindly.

## 4. Current stable versions (`npm view <pkg> version`, 2026-12-05)
next 16.5.0 (engines node >=20.9.0; dist-tag latest; canary 16.6.0-canary.4) | react 19.3.1 | tailwindcss 4.3.5 (+ @tailwindcss/postcss 4.3.5) | motion 15.0.1 | ai 7.1.1 | @ai-sdk/openai 4.0.130 | viem 2.58.10 | zod 4.6.7 | lucide-react 1.88.0 | gray-matter 4.0.3 (unmaintained since 2019 but stable; alt: `yaml` 2.9.1 for manual front-matter split) | yaml 2.9.1 | @upstash/redis 1.41.1 | vitest 5.1.2 | @playwright/test 1.65.2 | wagmi 3.7.12 (if wallet connect needed) | @x402/core,evm,fetch,next,paywall,extensions,express,svm 2.33.0 | @x402/axios 2.32.0
- Peer deps: @x402/next -> next >=16.4.6, @x402/paywall ^2.33.0 (optional). @x402/evm has NO peer deps (viem ^2.48.11, zod, @x402/core are regular dependencies, so a second viem copy may be installed if app viem differs; app's 2.58.10 satisfies the range). @x402/core -> zod ^4.6.6 (so use zod 4.x; compatible with zod 4.6.7). @x402/fetch -> @x402/core only. No react peer except @x402/paywall (react ^19).
- Version notes to sanity check at implementation time: ai 7.x / @ai-sdk/openai 4.x are new majors relative to training data; consult https://ai-sdk.dev docs for the 7.x API before coding (not researched here). lucide-react is now 1.x; motion 15.x, vitest 5.x likewise.

## Key blockers / surprises
1. Monad ERC-8004 guide lists mainnet-only addresses; testnet registries are 0x8004A818... (Identity) and 0x8004B663... (Reputation) per erc-8004 repo README; verified live on testnet. Mainnet-address code is empty on testnet.
2. Monad x402 guide is stale re: custom USDC parser; @x402/evm >= 2.28.0 has testnet USDC built in (verified in 2.33.0 bytecode table).
3. viem monadTestnet explorer URL outdated.
4. Faucet eligibility and explorer tx URL format UNCONFIRMED.
5. Facilitator live and advertises eip155:10143 exact (verified).
