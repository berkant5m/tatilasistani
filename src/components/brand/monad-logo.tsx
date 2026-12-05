import { cn } from "@/lib/cn";

/**
 * Official Monad logo (public/brand/monad.svg), split into its mark and
 * wordmark crops so the wordmark can be shown in white on dark surfaces while
 * the mark keeps its original color. Artwork is unchanged.
 */
export function MonadLogo({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-[0.32em]", className)} role="img" aria-label="Monad">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/monad_mark.svg" alt="" className="h-full w-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/monad_word.svg" alt="" className={cn("h-full w-auto", tone === "light" && "brightness-0 invert")} />
    </span>
  );
}

export function MonadMark({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/monad_mark.svg" alt="Monad" className={cn("h-5 w-auto", className)} />;
}
