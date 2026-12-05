<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/main_logo_white.svg">
  <img src="public/brand/main_logo_black.svg" alt="tatilasistanı" height="56">
</picture>

### The future of travel is agentic.

**Your memory. Your agent. Your journey.**

[**Live demo**](https://www.tatilasistani.com) · [**Open the app**](https://www.tatilasistani.com/app) · [**TripProof contract**](https://testnet.monadvision.com/address/0x0a9dfae5ae1ef86b0be0824a75296c8b87b5abf7) · [**Türkçe**](#-türkçe)

![Monad Testnet](https://img.shields.io/badge/Monad-Testnet-836EF9?style=flat-square)
![ERC-8004](https://img.shields.io/badge/ERC--8004-agent%20identity-111111?style=flat-square)
![x402](https://img.shields.io/badge/x402-USDC%20payments-111111?style=flat-square)
![Next.js](https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=nextdotjs)
![Solidity](https://img.shields.io/badge/Solidity-0.8.30-111111?style=flat-square&logo=solidity)

<img src="docs/images/landing.png" alt="tatilasistanı landing page" width="860">

</div>

---

## 🇬🇧 English

### In one sentence

**tatilasistanı is an AI travel assistant that plans your trip for you, and every company it works with, every payment it makes and every rating it collects is written to a public record that nobody can change.**

### Why it matters

AI assistants are starting to buy things for us. That raises three simple questions. tatilasistanı answers each one on the blockchain:

| The question | Our promise | How |
|---|---|---|
| Is this company real? | **No fake providers** | Every service agent has an on-chain identity (ERC-8004) |
| What did the AI pay, and to whom? | **No hidden fees** | Every payment has a public receipt (x402 on Monad) |
| Can it spend without asking? | **No unapproved spending** | It can only spend the small budget you approve |

And one more: **no fake reviews.** A rating can only come from a trip that was really planned and sealed.

### How it works

```mermaid
sequenceDiagram
    actor You
    participant Agent as Your agent
    participant Monad
    participant Services as Service agents

    You->>Agent: "Plan five nights in Antalya for two"
    Agent->>Agent: Read your travel memory (traveler.md)
    Agent->>Monad: Find verified agents (ERC-8004 Identity Registry)
    Agent->>Services: Ask for offers
    Services-->>Agent: HTTP 402: a firm quote costs 0.01 USDC
    You->>Agent: Approve a small budget
    Agent->>Services: Pay with x402 (USDC on Monad)
    Agent->>Monad: Verify the receipt
    You->>Monad: Seal the trip and rate each service (TripProof)
```

1. **Memory.** You describe how you like to travel once. It is saved in your browser as a simple `traveler.md` file.
2. **Discovery.** Your agent reads service agents from the ERC-8004 registry on Monad and keeps only the ones that match your request.
3. **Approval.** Firm quotes are paid endpoints. You see the amount, the recipient and the expiry, then approve.
4. **Payment.** Your agent pays in test USDC through x402 and checks every receipt on Monad.
5. **Proof.** You get a trip plan you can export as `trip.md`. You can seal it on Monad and rate each service, all in one transaction.

### Where the blockchain is used

Think of a blockchain as **a shared notebook kept on thousands of computers**. Anyone can read it. Nobody can erase it, including us. **Monad** is a fast, low-cost blockchain that speaks the same language as Ethereum (EVM). That speed is what makes 0.01 USDC payments practical.

| Piece | Everyday analogy | What it does here |
|---|---|---|
| **ERC-8004 Identity Registry** | An ID card | Each service agent has an owner, a payment wallet and a public profile |
| **x402 + USDC** | Paying at the door and getting a receipt | Your agent pays per request over HTTP and verifies the receipt |
| **TripProof** (our smart contract) | A notary stamp | Stores the fingerprint (hash) of your `trip.md` so it can be checked later |
| **ERC-8004 Reputation Registry** | Reviews nobody can delete | TripProof leaves one 1–5 star rating per agent, in the same transaction |

> **Why not a normal database?** In our own database you would have to trust us. On Monad nobody can edit the record, and any other AI assistant can read the same identities and ratings because they follow an open standard.

### Live on Monad Testnet

| | Address |
|---|---|
| TripProof (verified source) | [`0x0a9dfae5ae1ef86b0be0824a75296c8b87b5abf7`](https://testnet.monadvision.com/address/0x0a9dfae5ae1ef86b0be0824a75296c8b87b5abf7) |
| Azure Bay Hotels: agent **#2598** | [registration tx](https://testnet.monadvision.com/tx/0x3e0ab923066bbc3bb7a91dc73ab0708df1763b32b21d3ebd746ec2852ab10bf9) |
| Bluewater Boat Tours: agent **#2599** | [registration tx](https://testnet.monadvision.com/tx/0xe3d2a391b1a815a72baeafd1c15075a2b4539f102591669702c88f8d387496b4) |
| Coastal Transfers: agent **#2600** | [registration tx](https://testnet.monadvision.com/tx/0x82b76a436f079360315a7e1f25fe41ef204fcf9ebc065d36c55ecc0662a92ae0) |
| ERC-8004 Identity Registry | [`0x8004A818BFB912233c491871b3d84c89A494BD9e`](https://testnet.monadvision.com/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| ERC-8004 Reputation Registry | [`0x8004B663056A597Dffe9eCcC1965A193B7388713`](https://testnet.monadvision.com/address/0x8004B663056A597Dffe9eCcC1965A193B7388713) |
| Test USDC | [`0x534b2f3A21130d7a60830c2Df862319e593943A3`](https://testnet.monadvision.com/address/0x534b2f3A21130d7a60830c2Df862319e593943A3) |

Chain: Monad Testnet, `eip155:10143`. The values were verified against official sources. See [docs/monad-integration-notes.md](docs/monad-integration-notes.md).

### What is real and what is a sample

| Real | Sample |
|---|---|
| Agent identities, discovery and ratings on Monad Testnet | Travel providers, offers and prices (fictional) |
| HTTP 402 challenges and x402 payments in test USDC | Bookings: none are made, every trip says "Not booked" |
| Receipt verification and trip sealing on-chain | The planner is scripted (labeled in the app), with no LLM yet |

Anyone can run the whole flow in preview mode. To try real payments and sealing, copy the **demo code** from **Settings** and paste it to unlock live mode. Live runs are rate-limited so the shared test wallet stays available for everyone.

### Try it

1. Open **[tatilasistani.com/app](https://www.tatilasistani.com/app)**. For real payments, go to **Settings**, copy the demo code and press **Unlock live mode**.
2. Pick **Antalya getaway** and press **Run agent**.
3. Watch it read your memory, find agents on Monad and request offers.
4. Approve the budget, see the payments and receipts, then open your trip.
5. On the trip page, rate each service and press **Seal on Monad**.
6. Open **Network** to see each agent's on-chain identity and ratings.

<div align="center"><img src="docs/images/trip.png" alt="A trip paid with x402 and sealed on Monad" width="860"></div>

### Safety by design

- **Policy before signing.** Every payment is checked first: network, token, recipient, endpoint, amount (0.01 USDC or less) and the remaining budget. Any mismatch is rejected before anything is signed.
- **Recipient = registered wallet.** The payee must equal `getAgentWallet(agentId)` in the Identity Registry.
- **Small, expiring budgets.** Each approval is capped at 0.03 USDC for 10 minutes, with a global cap of 0.5 USDC per day and idempotent retries.
- **Honest receipts.** A receipt is shown only after a USDC `Transfer` log is verified on Monad.
- **Private memory.** Your travel memory never goes on-chain. Providers only see the minimal quote parameters.
- **TripProof rules.** Only the app's recorder wallet can seal, each trip is sealed once, ratings are 1–5 stars, and only registered agents can be rated.

### Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · viem · `@x402/*` v2 · Solidity 0.8.30 · Vitest · Playwright · Vercel

### Run it locally

Requires Node.js 22+.

```bash
npm install
cp .env.example .env.local   # preview mode works with no values
npm run dev                  # http://localhost:3000 (workspace at /app)
```

<details>
<summary><b>Going live on Monad Testnet</b></summary>

1. `npm run wallets` creates testnet keys and secrets in `.env.local` and prints only the addresses.
2. Fund the wallets with free test tokens:
   - Provider: **MON** from https://faucet.monad.xyz
   - Buyer: **USDC** from https://faucet.circle.com (Monad Testnet), plus a little **MON** for sealing.
3. Deploy to a public HTTPS URL and set `NEXT_PUBLIC_APP_URL` and `AGENT_METADATA_ORIGIN` to it.
4. `npm run register` registers the agents (use `--update` if the URL changes) and writes `AGENT_IDS`.
5. `npm run contracts:compile && npm run contracts:deploy` deploys TripProof, writes `TRIP_PROOF_ADDRESS` and verifies the source on Sourcify.
6. Add `PROVIDER_PAY_TO_ADDRESS`, `BUYER_PRIVATE_KEY`, `SESSION_SECRET`, `OPERATOR_SECRET`, `AGENT_IDS` and `TRIP_PROOF_ADDRESS` to your hosting environment. **Never** add `PROVIDER_PRIVATE_KEY`.
7. In the app, open **Settings** and enter the operator code to unlock live mode.

</details>

<details>
<summary><b>Quality checks</b></summary>

```bash
npm run lint
npm run typecheck
npm test        # policy, store, intent, selection, traveler.md, trip proof, TripProof contract (in-memory EVM)
npm run build
```

</details>

<details>
<summary><b>Project structure</b></summary>

```
contracts/            TripProof.sol and a test double of the Reputation Registry
scripts/              wallets, agent registration, contract compile and deploy, smoke tests
src/app/(marketing)   landing page
src/app/app           agent workspace: agent, memory, trips, network, activity, settings
src/app/api           planner stream, permissions, payments, trip sealing, provider APIs
src/lib/discovery     ERC-8004 reads → registration file → travel.md manifest
src/lib/payments      policy, x402 buyer, receipt verification
src/lib/monad         chain client, ABIs, TripProof writer
tests/                Vitest suites
```

</details>

### Roadmap

- An LLM planner, with the scripted planner kept as a fallback
- Real hotel and tour partners publishing their own `travel.md`
- Durable spend state (Redis) for public live payments
- An MCP server so any AI assistant can use the same network
- Mainnet USDC

---

## 🇹🇷 Türkçe

### Tek cümlede

**tatilasistanı, tatilini senin yerine planlayan bir yapay zekâ asistanıdır. Kimle çalıştığı, kime ne ödediği ve hangi puanları aldığı, kimsenin değiştiremeyeceği herkese açık bir deftere yazılır.**

### Neden önemli?

Yapay zekâ asistanları bizim adımıza alışveriş yapmaya başlıyor. Bu da üç basit soru doğuruyor. tatilasistanı her birini blockchain üzerinde yanıtlıyor:

| Soru | Sözümüz | Nasıl |
|---|---|---|
| Bu firma gerçek mi? | **Sahte firma yok** | Her hizmet ajanının zincir üstünde bir kimliği var (ERC-8004) |
| Yapay zekâ kime ne ödedi? | **Gizli ücret yok** | Her ödemenin herkese açık bir fişi var (Monad üzerinde x402) |
| Bana sormadan harcar mı? | **İzinsiz harcama yok** | Sadece senin onayladığın küçük bütçeyi harcayabilir |

Bir de **sahte yorum yok:** puan, yalnızca gerçekten planlanıp mühürlenmiş bir geziden gelebilir.

### Nasıl çalışır?

1. **Hafıza.** Nasıl seyahat etmeyi sevdiğini bir kez anlatırsın. Tarayıcında basit bir `traveler.md` dosyası olarak saklanır.
2. **Keşif.** Asistan, Monad'daki ERC-8004 kayıt defterinden hizmet ajanlarını bulur ve isteğine uyanları seçer.
3. **Onay.** Kesin fiyat teklifleri ücretlidir. Tutarı, alıcıyı ve süreyi görür, sonra onaylarsın.
4. **Ödeme.** Asistan, x402 ile test USDC öder ve her fişi Monad üzerinde doğrular.
5. **Kanıt.** `trip.md` olarak dışa aktarabileceğin bir gezi planı alırsın. Bu planı Monad'da mühürleyip her hizmete puan verebilirsin, hepsi tek işlemde.

### Blockchain nerede kullanılıyor?

Blockchain'i **binlerce bilgisayarda aynı anda tutulan ortak bir defter** gibi düşün. Herkes okuyabilir, kimse silemez, biz dahil. **Monad**, Ethereum ile aynı dili (EVM) konuşan, hızlı ve ucuz bir blockchain. Bu hız sayesinde 0,01 USDC gibi küçük ödemeler mantıklı hale geliyor.

| Parça | Günlük hayattaki karşılığı | Bizde ne yapıyor |
|---|---|---|
| **ERC-8004 Kimlik Kaydı** | Kimlik kartı | Her hizmet ajanının sahibi, ödeme cüzdanı ve açık profili |
| **x402 + USDC** | Kapıda ödeyip fiş almak | Asistan istek başına internet üzerinden öder ve fişi doğrular |
| **TripProof** (bizim akıllı sözleşmemiz) | Noter mührü | `trip.md` dosyasının parmak izini (hash) saklar, sonradan kontrol edilebilir |
| **ERC-8004 Puan Kaydı** | Silinemeyen müşteri yorumu | TripProof, aynı işlemde her ajana 1–5 yıldız puan yazar |

> **Neden normal bir veritabanı değil?** Kendi veritabanımızda olsaydı bize güvenmek zorunda kalırdın. Monad'da kaydı kimse değiştiremez. Açık bir standart olduğu için başka yapay zekâ asistanları da aynı kimlik ve puanları okuyabilir.

### Gerçek olan ve örnek olan

| Gerçek | Örnek |
|---|---|
| Monad Testnet'te ajan kimlikleri, keşif ve puanlar | Seyahat firmaları, teklifler ve fiyatlar (hayali) |
| HTTP 402 ve test USDC ile x402 ödemeleri | Rezervasyon yapılmaz, her gezi "Not booked" olarak işaretlenir |
| Fiş doğrulama ve zincir üstünde gezi mühürleme | Planlayıcı kural tabanlıdır (uygulamada belirtilir), henüz LLM yok |

Herkes akışın tamamını önizleme modunda deneyebilir. Gerçek ödeme ve mühürlemeyi denemek için **Settings** sayfasındaki **demo kodunu** kopyalayıp yapıştırman yeterli. Canlı denemeler sınırlıdır, böylece ortak test cüzdanı herkes için kullanılabilir kalır.

### Dene

1. **[tatilasistani.com/app](https://www.tatilasistani.com/app)** adresini aç. Gerçek ödeme için **Settings** sayfasında demo kodunu kopyala ve **Unlock live mode**'a bas.
2. **Antalya getaway** örneğini seç ve **Run agent**'a bas.
3. Asistanın hafızanı okuduğunu, Monad'da ajanları bulduğunu ve teklif istediğini izle.
4. Bütçeyi onayla, ödemeleri ve fişleri gör, sonra gezini aç.
5. Gezi sayfasında her hizmete puan ver ve **Seal on Monad**'a bas.
6. **Network** sayfasında ajanların zincir üstü kimliklerini ve puanlarını gör.

### Güvenlik

- **İmzadan önce kural kontrolü.** Her ödeme önce kontrol edilir: ağ, token, alıcı, adres, tutar (en fazla 0,01 USDC) ve kalan bütçe. Uymayan ödeme imzalanmadan reddedilir.
- **Alıcı = kayıtlı cüzdan.** Ödeme sadece ajanın kimlik kaydındaki cüzdana yapılabilir.
- **Küçük ve süreli bütçe.** Her onay en fazla 0,03 USDC ve 10 dakika geçerli. Günlük üst sınır 0,5 USDC.
- **Dürüst fişler.** Fiş, sadece Monad'da USDC transferi doğrulandıktan sonra gösterilir.
- **Gizli hafıza.** Seyahat hafızan asla zincire yazılmaz.
- **TripProof kuralları.** Sadece uygulamanın cüzdanı mühürleyebilir. Her gezi bir kez mühürlenir, puanlar 1–5 yıldız arasıdır ve sadece kayıtlı ajanlar puanlanabilir.

### Yerelde çalıştır

Node.js 22+ gerekir.

```bash
npm install
cp .env.example .env.local   # önizleme modu hiçbir değer olmadan çalışır
npm run dev                  # http://localhost:3000 (çalışma alanı: /app)
```

Canlı kurulum adımları için İngilizce bölümdeki **Going live on Monad Testnet** kısmına bakabilirsin.

### Yol haritası

- LLM tabanlı planlayıcı (kural tabanlı planlayıcı yedek olarak kalır)
- Kendi `travel.md` dosyasını yayınlayan gerçek otel ve tur iş ortakları
- Herkese açık canlı ödeme için kalıcı harcama kaydı (Redis)
- Her yapay zekâ asistanının aynı ağı kullanabilmesi için MCP sunucusu
- Mainnet USDC

---

<div align="center">
<sub>Photography under the Unsplash License, see <a href="public/images/CREDITS.md">credits</a>. The logo and brand belong to tatilasistanı.</sub>
</div>
