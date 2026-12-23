"use client";

import AppShell from "./AppShell";
import { DeskModeProvider } from "./DeskMode";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DeskModeProvider>
      <AppShell>{children}</AppShell>
    </DeskModeProvider>
  );
}
