import Image from "next/image";
import { Reveal } from "@/components/motion/reveal";
import hero from "../../../public/images/hero.jpg";
import hotel from "../../../public/images/hotel.jpg";
import boat from "../../../public/images/boat.jpg";

const TILES = [
  { img: hotel, label: "Hotel", detail: "Sea view, breakfast, quiet", alt: "Infinity pool overlooking a calm turquoise sea" },
  { img: boat, label: "Experience", detail: "A gulet, a cove, a slow sunset", alt: "Wooden gulet and sailing yacht moored in a calm bay at dusk" },
];

/** Editorial photography band. Images are illustrative (Unsplash License), not provider inventory. */
export function EditorialBand() {
  return (
    <section className="border-b border-line">
      <div className="container-page py-20 md:py-28">
        <Reveal className="grid gap-6 md:grid-cols-12 md:items-end">
          <h2 className="text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] md:col-span-7 md:text-[52px]">
            Plan the trip,
            <br />
            not the tabs.
          </h2>
          <p className="max-w-[440px] text-[17px] leading-[1.6] text-muted md:col-span-5">
            Say it once. Your agent compares stays, experiences and transfers across the network and comes back with one coherent
            plan that respects your budget.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-12">
          <Reveal className="relative overflow-hidden rounded-[var(--radius-card)] md:col-span-7 md:row-span-2">
            <Image src={hero} alt="Aerial view of a calm turquoise Mediterranean cove" placeholder="blur" sizes="(min-width: 768px) 58vw, 100vw" className="h-full min-h-[320px] w-full object-cover" priority={false} />
            <span className="absolute bottom-4 left-4 rounded-full bg-paper/90 px-3 py-1.5 text-[12px] font-semibold backdrop-blur">Antalya · 5 nights · 2 guests</span>
          </Reveal>
          {TILES.map((t, i) => (
            <Reveal key={t.label} delay={(i + 1) * 90} className="relative overflow-hidden rounded-[var(--radius-card)] md:col-span-5">
              <Image src={t.img} alt={t.alt} placeholder="blur" sizes="(min-width: 768px) 42vw, 100vw" className="aspect-[16/10] w-full object-cover" />
              <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-full bg-paper/90 py-1.5 pl-3.5 pr-1.5 backdrop-blur">
                <span className="truncate text-[12px] text-muted"><span className="font-semibold text-ink">{t.label}</span> · {t.detail}</span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
