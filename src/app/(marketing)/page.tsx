import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Hero } from "@/components/marketing/hero";
import { EditorialBand } from "@/components/marketing/editorial-band";
import { MemorySection, MonadSection, ProductLoopSection } from "@/components/marketing/sections";
import { PipelineSection } from "@/components/marketing/pipeline";
import { GlassCoinsCta } from "@/components/marketing/glass-coins-cta";
import { serverConfig } from "@/lib/config/server";

export default function HomePage() {
  const agentIds = Object.fromEntries(Object.entries(serverConfig().agentIds).map(([slug, id]) => [slug, id.toString()]));
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <ProductLoopSection agentIds={agentIds} />
        <PipelineSection />
        <EditorialBand />
        <MemorySection />
        <MonadSection />
        <GlassCoinsCta />
      </main>
      <SiteFooter />
    </>
  );
}
