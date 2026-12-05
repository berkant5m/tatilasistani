import type { Metadata } from "next";
import { Suspense } from "react";
import { TripDetail } from "@/components/workspace/trips";

export const metadata: Metadata = { title: "Trip" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton m-8 h-64 rounded-[var(--radius-card)]" />}>
      <TripDetail />
    </Suspense>
  );
}
