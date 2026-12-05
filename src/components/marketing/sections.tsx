import { ArrowUpRight, ArrowsClockwise, Fingerprint, FileText, Lock, Receipt, Search, ShieldCheck, Sparkle } from "@/components/ui/icons";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { MonadLogo, MonadMark } from "@/components/brand/monad-logo";
import { ProductLoop } from "./product-loop";
import { DEFAULT_PROFILE, toTravelerMarkdown } from "@/lib/memory/traveler";
import { explorer, IDENTITY_REGISTRY } from "@/lib/monad/constants";

function SectionHeading({ title, body, className }: { title: React.ReactNode; body: React.ReactNode; className?: string }) {
  return (
    <Reveal className={className ?? "mx-auto max-w-[720px] text-center"}>
      <h2 className="text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-balance md:text-[56px]">{title}</h2>
      <p className="mx-auto mt-5 max-w-[560px] text-[16px] leading-[1.6] text-muted text-pretty md:text-[18px]">{body}</p>
    </Reveal>
  );
}

/* ── Product loop ──────────────────────────────────────────────────────────── */

export function ProductLoopSection({ agentIds }: { agentIds: Record<string, string> }) {
  return (
    <section id="product" className="relative scroll-mt-24 pb-16 pt-10 md:pb-20">
      <div className="container-page">
        <SectionHeading
          title="From one sentence to a verified trip."
          body="This is the real workspace flow: memory, discovery on Monad, paid quotes, your approval and receipts you can check."
        />
        <div className="mt-12 md:mt-16">
          <ProductLoop agentIds={agentIds} />
        </div>
      </div>
    </section>
  );
}

/* ── Memory ────────────────────────────────────────────────────────────────── */

const PROFILE: Array<{ label: string; values: string[] }> = [
  { label: "Travel style", values: ["Relaxed", "Slow pace"] },
  { label: "Travelers", values: ["2 adults"] },
  { label: "Hotel", values: ["Sea view", "Breakfast", "Quiet"] },
  { label: "Interests", values: ["Boat tours", "Local food", "Sunset"] },
  { label: "Getting around", values: ["Private transfer"] },
];

const MEMORY_POINTS = [
  { icon: Sparkle, title: "Preferences only", body: "No names, emails, dates or booking codes." },
  { icon: Lock, title: "Yours to keep", body: "Stored in your browser. Export or reset anytime." },
  { icon: ShieldCheck, title: "Never on-chain", body: "Providers only see minimal quote parameters." },
];

/** Minimal YAML highlighter for the front matter preview. */
function YamlLine({ line }: { line: string }) {
  if (line.trim() === "---") return <span className="text-white/30">---</span>;
  const kv = /^(\s*)([\w-]+)(:)(.*)$/.exec(line);
  if (kv) {
    const [, indent, key, colon, rest] = kv;
    const value = rest.trim();
    return (
      <>
        {indent}
        <span className="text-violet">{key}</span>
        <span className="text-white/40">{colon}</span>
        {value && <span className={/^\d/.test(value) ? " text-lime" : " text-white/85"}> {value}</span>}
      </>
    );
  }
  const item = /^(\s*)(- )(.*)$/.exec(line);
  if (item) {
    return (
      <>
        {item[1]}
        <span className="text-white/35">{item[2]}</span>
        <span className="text-white/85">{item[3]}</span>
      </>
    );
  }
  return <span className="text-white/60">{line}</span>;
}

export function MemorySection() {
  const lines = toTravelerMarkdown(DEFAULT_PROFILE).trimEnd().split("\n");
  return (
    <section id="memory" className="scroll-mt-24 bg-canvas py-24 md:py-32">
      <div className="container-page">
        <SectionHeading
          title="Your travel memory goes wherever you do."
          body={
            <>
              Budget, pace, the places you sleep well in. Edit it as a simple profile and take it anywhere as{" "}
              <span className="font-mono text-[0.9em] text-ink">traveler.md</span>.
            </>
          }
        />

        <Reveal delay={100} className="mx-auto mt-14 max-w-[1080px] md:mt-16">
          <div className="overflow-hidden rounded-[28px] border border-line bg-paper shadow-[0_40px_80px_-48px_rgb(16_16_16/0.4)]">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-1 rounded-full bg-surface p-1 text-[13px] font-medium">
                <span className="rounded-full bg-paper px-3 py-1 shadow-[var(--shadow-soft)]">Profile</span>
                <span className="flex items-center gap-1.5 px-3 py-1 text-muted">
                  <FileText className="size-3.5" aria-hidden /> traveler.md
                </span>
              </div>
              <span className="hidden items-center gap-1.5 text-[12px] text-muted sm:flex">
                <Lock className="size-3.5" aria-hidden /> Private · stored in your browser
              </span>
            </div>

            <div className="relative grid grid-cols-[minmax(0,1fr)] md:grid-cols-2">
              <dl className="space-y-5 p-6 md:p-8">
                <div>
                  <dt className="text-[12px] font-medium text-muted">Budget</dt>
                  <dd className="mt-2">
                    <div className="flex items-baseline justify-between text-[15px] font-semibold tabular">
                      <span>€800</span>
                      <span>€1,500</span>
                    </div>
                    <div className="relative mt-2 h-1.5 rounded-full bg-surface">
                      <span className="absolute inset-y-0 left-[22%] right-[12%] rounded-full bg-gradient-to-r from-violet to-violet-deep" />
                    </div>
                  </dd>
                </div>
                {PROFILE.map((row) => (
                  <div key={row.label}>
                    <dt className="text-[12px] font-medium text-muted">{row.label}</dt>
                    <dd className="mt-2 flex flex-wrap gap-1.5">
                      {row.values.map((v) => (
                        <span key={v} className="rounded-full border border-line px-3 py-1 text-[13px] font-medium">
                          {v}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>

              <span className="absolute left-1/2 top-1/2 z-10 hidden size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper shadow-[var(--shadow-soft)] md:flex" aria-hidden>
                <ArrowsClockwise className="size-4" />
              </span>

              <div className="relative bg-ink">
                <pre className="max-h-[440px] overflow-hidden p-6 font-mono text-[12.5px] leading-[1.75] [mask-image:linear-gradient(to_bottom,black_75%,transparent)] md:p-8">
                  <code>
                    {lines.map((line, i) => (
                      <span key={i} className="flex gap-4">
                        <span className="w-5 shrink-0 select-none text-right text-white/20">{i + 1}</span>
                        <span className="whitespace-pre">
                          <YamlLine line={line} />
                        </span>
                      </span>
                    ))}
                  </code>
                </pre>
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {MEMORY_POINTS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <div>
                  <h3 className="text-[15px] font-semibold">{title}</h3>
                  <p className="mt-0.5 text-[14px] leading-[1.55] text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <ButtonLink href="/app/memory" variant="primary">
              Edit your memory
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Monad ─────────────────────────────────────────────────────────────────── */

const PILLARS = [
  { icon: Fingerprint, title: "Identity", body: "Every service agent holds an ERC-8004 identity on Monad: an owner, a wallet and a link to its public registration file." },
  { icon: Search, title: "Discovery", body: "Your agent reads those identities from the registry, resolves their manifests and keeps only services that match your request." },
  { icon: Receipt, title: "Settlement", body: "Paid endpoints answer with HTTP 402. After you approve a small budget, your agent settles in test USDC via x402 and verifies the receipt." },
];

export function MonadSection() {
  return (
    <section id="monad" className="scroll-mt-24 py-24 md:py-32">
      <div className="container-page grid gap-14 lg:grid-cols-12 lg:items-center">
        <Reveal className="lg:col-span-6">
          <h2 className="text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] text-balance md:text-[52px]">
            Powered by Monad, built for real interactions.
          </h2>
          <div className="mt-10 space-y-8">
            {PILLARS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#836ef9]/10 text-[#6e54ff]">
                  <Icon className="size-5" weight="bold" aria-hidden />
                </span>
                <div>
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em]">{title}</h3>
                  <p className="mt-1.5 text-[15px] leading-[1.6] text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delay={120} className="lg:col-span-5 lg:col-start-8">
          <div className="dark-surface relative overflow-hidden rounded-[28px] bg-[linear-gradient(150deg,#8f7bff_0%,#6e54ff_42%,#3a1ca8_78%,#200052_100%)] p-7 text-paper shadow-[0_40px_80px_-36px_rgb(110_84_255/0.65)] md:p-8">
            <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-white/20 blur-3xl" aria-hidden />
            <MonadMark className="pointer-events-none absolute -bottom-16 -right-12 h-64 opacity-[0.13] brightness-0 invert" />
            <div className="absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/20" aria-hidden />

            <div className="relative">
              <div className="flex items-center justify-between">
                <MonadLogo tone="light" className="h-[18px] [&>img:first-child]:brightness-0 [&>img:first-child]:invert" />
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">Example receipt</span>
              </div>
              <p className="mt-10 text-[13px] text-white/70">Premium quote · Azure Bay Hotels</p>
              <p className="mt-1 text-[48px] font-semibold leading-none tracking-[-0.03em] tabular">
                0.01 <span className="text-[18px] font-medium text-white/70">test USDC</span>
              </p>
              <dl className="mt-8 space-y-3 border-t border-white/20 pt-6 font-mono text-[12px]">
                {[
                  ["Protocol", "x402 v2 · exact"],
                  ["Network", "Monad Testnet · 10143"],
                  ["Payee", "Registered agent wallet"],
                  ["Status", "Confirmed on-chain"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-white/60">{k}</dt>
                    <dd className="text-right">{v}</dd>
                  </div>
                ))}
              </dl>
              <a
                href={explorer.address(IDENTITY_REGISTRY)}
                target="_blank"
                rel="noreferrer"
                className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[#3a1ca8] transition-opacity hover:opacity-90"
              >
                View the Identity Registry <ArrowUpRight className="size-3.5" weight="bold" aria-hidden />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
