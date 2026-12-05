"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "@/components/ui/icons";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";

const NAV = [
  { href: "/#product", label: "Product" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#memory", label: "Memory" },
  { href: "/#monad", label: "Monad" },
];

/** Floating black pill header. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="pointer-events-none sticky top-0 z-50 px-3 pt-3 md:px-6 md:pt-4">
      <div
        className="header-pill dark-surface pointer-events-auto mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-4 rounded-full pl-5 pr-2 text-paper md:h-16 md:pl-7"
      >
        <Logo tone="light" className="h-[22px] md:h-6" />
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-full px-4 py-2 text-[14px] font-medium text-white/60 transition-colors hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <Link href="/app/network" className="hidden rounded-full px-4 py-2 text-[14px] font-medium text-white/60 transition-colors hover:text-white md:inline-flex lg:hidden xl:inline-flex">
            Explore network
          </Link>
          <ButtonLink href="/app" variant="inverse" className="hidden h-10 px-5 sm:inline-flex md:h-12 md:px-6">
            Launch App
          </ButtonLink>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full text-white hover:bg-white/10 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="header-pill dark-surface rise-in pointer-events-auto mx-auto mt-2 flex max-w-[1120px] flex-col gap-1 rounded-[28px] p-3 text-paper lg:hidden"
        >
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3.5 text-[17px] font-semibold hover:bg-white/8">
              {item.label}
            </Link>
          ))}
          <ButtonLink href="/app" variant="inverse" size="lg" className="mt-2 w-full">
            Launch App <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </nav>
      )}
    </header>
  );
}
