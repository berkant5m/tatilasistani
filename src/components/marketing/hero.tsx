import { ArrowRight } from "@/components/ui/icons";
import { ButtonLink } from "@/components/ui/button";
import { WordReveal } from "@/components/motion/word-reveal";
import { MonadLogo } from "@/components/brand/monad-logo";
import { SignalMap } from "./signal-map";

export function Hero() {
  return (
    <section className="relative -mt-[76px] overflow-hidden pt-[76px] md:-mt-20 md:pt-20">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,rgb(167_139_250/0.16),transparent_70%)]" aria-hidden />
      <div className="container-page relative flex flex-col items-center pt-10 text-center md:pt-14">
        <p className="rise-in inline-flex h-9 items-center gap-2 rounded-full border border-line bg-paper pl-4 pr-4 text-[13px] font-medium text-muted shadow-[var(--shadow-soft)]">
          Built on <MonadLogo className="h-[15px]" />
        </p>
        <h1 className="mt-6 max-w-[900px] text-[44px] font-semibold leading-[1.03] tracking-[-0.04em] sm:text-[62px] lg:text-[76px]">
          <WordReveal lines={["The future of travel", "is agentic."]} delay={80} />
        </h1>
        <p className="rise-in mt-5 max-w-[580px] text-[17px] leading-[1.6] text-muted text-pretty md:text-[18px]" style={{ animationDelay: "380ms" }}>
          A personal travel agent that remembers how you travel, discovers connected services and handles authorized
          transactions on Monad.
        </p>
        <div className="rise-in mt-7 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "500ms" }}>
          <ButtonLink href="/app" size="lg">
            Try the demo <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
          <ButtonLink href="/app/network" variant="secondary" size="lg">
            Explore the network
          </ButtonLink>
        </div>
      </div>
      <div className="rise-in relative mt-4 px-2 md:-mt-2 md:px-6" style={{ animationDelay: "250ms" }}>
        <div className="-ml-[52%] w-[190%] sm:ml-0 sm:w-auto">
          <SignalMap />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-paper via-paper/70 to-transparent" aria-hidden />
      </div>
    </section>
  );
}
