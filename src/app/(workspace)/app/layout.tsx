import type { Metadata } from "next";
import { AppShell } from "@/components/workspace/app-shell";

export const metadata: Metadata = { title: "Workspace", robots: { index: false } };

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
