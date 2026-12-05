import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "@/components/ui/icons";
import { LogoMark } from "@/components/brand/logo";
import { MonadLogo } from "@/components/brand/monad-logo";
import { IDENTITY_REGISTRY, explorer } from "@/lib/monad/constants";

const COLUMNS: Array<{ title: string; links: Array<{ href: string; label: string; external?: boolean }> }> = [
  {
    title: "Product",
    links: [
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#memory", label: "Travel memory" },
      { href: "/app", label: "Launch App" },
    ],
  },
  {
    title: "Network",
    links: [
      { href: "/app/network", label: "Explore agents" },
      { href: "/#monad", label: "Why Monad" },
      { href: "/app/activity", label: "Activity" },
      { href: explorer.address(IDENTITY_REGISTRY), label: "Identity Registry", external: true },
    ],
  },
  {
    title: "Developers",
    links: [
      { href: "/api/providers/azure-bay-hotels/manifest", label: "travel.md manifest" },
      { href: "/api/providers/azure-bay-hotels/registration", label: "ERC-8004 registration" },
      { href: "/api/status", label: "System status" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="dark-surface relative overflow-hidden bg-ink text-paper">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(ellipse_55%_60%_at_50%_100%,rgb(109_79_216/0.35),transparent_70%)]" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" aria-hidden />

      <div className="container-page relative grid gap-12 pt-20 md:grid-cols-[1.2fr_2fr] md:pt-24">
        <div className="max-w-[340px]">
          <LogoMark tone="light" className="size-11" />
          <p className="mt-7 text-[28px] font-semibold leading-[1.15] tracking-[-0.03em]">
            Your memory.
            <br />
            Your agent.
            <br />
            Your journey.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-[14px] font-semibold text-white">{col.title}</p>
              <ul className="mt-5 space-y-3.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[15px] text-white/75 transition-colors hover:text-white">
                        {l.label} <ArrowUpRight className="size-3.5 opacity-60" aria-hidden />
                      </a>
                    ) : (
                      <Link href={l.href} className="text-[15px] text-white/75 transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="container-page relative mt-16 flex flex-col gap-4 border-t border-white/10 py-7 text-[13px] text-white/45 md:flex-row md:items-center md:justify-between">
        <p>© 2026 tatilasistanı</p>
        <p className="flex items-center gap-2.5">
          Built on <MonadLogo tone="light" className="h-4" />
          <span className="text-white/25">·</span>
          <span className="font-mono text-[12px]">Testnet 10143</span>
        </p>
      </div>

      <div className="relative -mb-[3.6vw] select-none px-3 md:px-6" aria-hidden>
        <Image
          src="/brand/wordmark_white.svg"
          alt=""
          width={1243}
          height={194}
          className="mx-auto w-full max-w-[1400px] [mask-image:linear-gradient(to_bottom,black_45%,rgb(0_0_0/0.35)_100%)]"
        />
      </div>
    </footer>
  );
}
