import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";

/** The game page: the header, then the game filling the rest of the screen. No footer. */
export default function GameLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="relative min-h-0 flex-1">
        {children}
      </main>
    </div>
  );
}
