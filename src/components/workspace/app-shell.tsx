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
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo href="/" className="h-[22px]" />
        </div>
        <Suspense fallback={<DesktopNav pathname="" />}>
          <WithPathname render={(p) => <DesktopNav pathname={p} />} />
        </Suspense>
        <div className="mt-auto rounded-[var(--radius-panel)] border border-line bg-canvas p-3.5 text-[12px] leading-[1.5] text-muted">
          <p className="flex items-center gap-2 font-semibold text-ink"><MonadLogo className="h-4" /> Testnet</p>
          <p className="mt-1">Fictional providers. Test tokens only. No real bookings.</p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md lg:hidden">
          <Suspense fallback={<MobileNav pathname="" />}>
            <WithPathname render={(p) => <MobileNav pathname={p} />} />
          </Suspense>
        </header>
        <main className="min-w-0">{children}</main>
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
    <div className="flex flex-col gap-4 border-b border-line bg-paper px-5 py-6 md:flex-row md:items-end md:justify-between md:px-8 md:py-8">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] md:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-[640px] text-[14px] leading-[1.55] text-muted md:text-[15px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-[var(--radius-card)] border border-line bg-paper", className)}>{children}</section>;
}
