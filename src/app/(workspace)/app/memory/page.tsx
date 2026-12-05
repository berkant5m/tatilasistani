import type { Metadata } from "next";
import { MemoryEditor } from "@/components/workspace/memory-editor";

export const metadata: Metadata = { title: "Memory" };

export default function Page() {
  return <MemoryEditor />;
}
