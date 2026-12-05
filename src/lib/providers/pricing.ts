/** Pure pricing for sample offers. Shared by the provider API and the itinerary builder. */
import type { Offer } from "./schemas";

export interface PriceLine {
  label: string;
  amountMinor: number;
}

export function priceOffer(offer: Offer, nights: number, guests: number): { totalMinor: number; lines: PriceLine[] } {
  const lines: PriceLine[] = [];
  switch (offer.unit) {
    case "per_night":
      lines.push({ label: `${nights} night${nights > 1 ? "s" : ""} × ${eur(offer.priceMinor)}`, amountMinor: offer.priceMinor * nights });
      lines.push({ label: "Taxes and fees", amountMinor: 6_000 });
      break;
    case "per_person":
      lines.push({ label: `${guests} guest${guests > 1 ? "s" : ""} × ${eur(offer.priceMinor)}`, amountMinor: offer.priceMinor * guests });
      break;
    case "per_group":
    case "per_trip":
      lines.push({ label: offer.unit === "per_group" ? "Private group rate" : "Return trip", amountMinor: offer.priceMinor });
      break;
  }
  return { totalMinor: lines.reduce((sum, l) => sum + l.amountMinor, 0), lines };
}

/** Indicative total used before a firm quote exists. */
export const indicativeTotal = (offer: Offer, nights: number, guests: number) => priceOffer(offer, nights, guests).totalMinor;

const eur = (minor: number) => `€${(minor / 100).toFixed(0)}`;
