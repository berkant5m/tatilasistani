import type { Metadata } from "next";
import { TripsList } from "@/components/workspace/trips";

export const metadata: Metadata = { title: "Trips" };

export default function Page() {
  return <TripsList />;
}
