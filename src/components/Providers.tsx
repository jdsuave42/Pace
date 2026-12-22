"use client";

import AppShell from "./AppShell";
import { DepthProvider } from "@/lib/depth";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DepthProvider>
      <AppShell>{children}</AppShell>
    </DepthProvider>
  );
}
