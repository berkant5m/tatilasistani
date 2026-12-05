import type { Metadata } from "next";
import { NetworkExplorer } from "@/components/workspace/network-explorer";

export const metadata: Metadata = { title: "Network" };

export default function Page() {
  return <NetworkExplorer />;
}
