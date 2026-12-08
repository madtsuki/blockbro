import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { Wordmark } from "@/components/Wordmark";

/** Height of the header, so the game page can fill the rest of the screen. */
export const HEADER_HEIGHT_CLASS = "h-16";

export function SiteHeader() {
  return (
    <header className="border-b-thick border-border bg-background">
      <div className={`mx-auto flex ${HEADER_HEIGHT_CLASS} max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6`}>
        <Link href="/" className="shrink-0 rounded-sm text-2xl sm:text-3xl" aria-label="BlockBro, home">
          <Wordmark />
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
