import { ArrowRight } from "@/components/ui/icons";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { GlassCoinsCanvas } from "./glass-coins-canvas";

export function GlassCoinsCta() {
  return (
    <section className="px-3 py-16 md:px-6 md:py-24">
      <Reveal className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] border border-line">
        {/* CSS twin of the WebGL field: shown while three.js loads or if WebGL is unavailable. */}
        <div
          className="absolute inset-0 bg-[#f7f5ff] [background-image:radial-gradient(ellipse_55%_75%_at_80%_38%,rgb(204_186_255/0.85),transparent_70%),radial-gradient(ellipse_40%_50%_at_42%_105%,rgb(230_250_184/0.7),transparent_70%)]"
          aria-hidden
        />
        <GlassCoinsCanvas />
        <div className="relative px-7 pb-[300px] pt-12 md:px-14 md:pb-[320px] md:pt-16 lg:max-w-[600px] lg:py-24">
          <h2 className="text-[38px] font-semibold leading-[1.04] tracking-[-0.035em] text-balance md:text-[58px]">
            Your next journey starts with an agent.
          </h2>
          <p className="mt-5 max-w-[440px] text-[16px] leading-[1.6] text-ink/65 md:text-[18px]">
            Tell it where you want to go. It remembers how you travel, finds verified services and pays only what you approve.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/app" size="lg">
              Launch tatilasistanı <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/app/network" variant="secondary" size="lg" className="bg-paper/70 backdrop-blur">
              Explore the network
            </ButtonLink>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
