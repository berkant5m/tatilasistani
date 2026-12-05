"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Compass, FileText, Map, Network, Settings } from "@/components/ui/icons";
import { Logo, LogoMark } from "@/components/brand/logo";
import { MonadLogo } from "@/components/brand/monad-logo";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/app", label: "Agent", icon: Compass, exact: true },
  { href: "/app/memory", label: "Memory", icon: FileText },
  { href: "/app/trips", label: "Trips", icon: Map },
  { href: "/app/network", label: "Network", icon: Network },
  { href: "/app/activity", label: "Activity", icon: Activity },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 z-10 hidden h-dvh flex-col border-r border-line bg-paper px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo href="/" className="h-[22px]" />
        </div>
        <Suspense fallback={<DesktopNav pathname="" />}>
          <WithPathname render={(p) => <DesktopNav pathname={p} />} />
        </Suspense>
        <div className="relative mt-auto overflow-hidden rounded-[20px] bg-ink p-4 text-paper">
          <div className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full bg-violet-deep/50 blur-2xl" aria-hidden />
          <div className="relative flex items-center justify-between">
            <MonadLogo tone="light" className="h-4" />
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-white/60">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-lime opacity-70" />
                <span className="relative inline-flex size-1.5 rounded-full bg-lime" />
              </span>
              Testnet
            </span>
          </div>
          <p className="relative mt-3 text-[12px] leading-[1.5] text-white/55">ERC-8004 identities and x402 payments on chain 10143.</p>
        </div>
      </aside>

      <div className="relative min-w-0">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_55%_70%_at_50%_0%,rgb(167_139_250/0.13),transparent_70%)]" aria-hidden />
        <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md lg:hidden">
          <Suspense fallback={<MobileNav pathname="" />}>
            <WithPathname render={(p) => <MobileNav pathname={p} />} />
          </Suspense>
        </header>
        <main className="relative min-w-0">{children}</main>
      </div>
    </div>
  );
}

function WithPathname({ render }: { render: (pathname: string) => React.ReactNode }) {
  return render(usePathname());
}

const isActive = (pathname: string, href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

function DesktopNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Workspace" className="mt-8 flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = isActive(pathname, href, exact);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-full px-3.5 text-[14px] font-medium transition-colors",
              active ? "bg-ink text-paper" : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNav({ pathname }: { pathname: string }) {
  return (
    <>
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/" aria-label="tatilasistanı home" className="flex items-center gap-2">
          <LogoMark className="size-7" />
        </Link>
        <span className="text-[13px] font-semibold">{NAV.find((n) => isActive(pathname, n.href, n.exact))?.label ?? "Workspace"}</span>
        <Link href="/" className="text-[13px] font-medium text-muted">
          Home
        </Link>
      </div>
      <nav aria-label="Workspace" className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
        {NAV.map(({ href, label, exact }) => {
          const active = isActive(pathname, href, exact);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[13px] font-medium", active ? "bg-ink text-paper" : "text-muted hover:bg-surface")}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5 px-4 pb-2 pt-8 md:flex-row md:items-end md:justify-between md:px-8 md:pt-12">
      <div>
        <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] md:text-[38px]">{title}</h1>
        {description && <p className="mt-2.5 max-w-[620px] text-[15px] leading-[1.55] text-muted md:text-[16px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-[24px] border border-line/80 bg-paper shadow-[0_1px_2px_rgb(16_16_16/0.04),0_18px_40px_-30px_rgb(16_16_16/0.22)]", className)}>{children}</section>;
}
