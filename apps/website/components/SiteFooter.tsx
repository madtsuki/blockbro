import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import { FOOTER_ITEMS } from "@/lib/nav";
import { LICENSE_URL, SOURCE_URL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="night mt-auto border-t-thick border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="space-y-2">
          <Link href="/" className="rounded-sm text-2xl" aria-label="BlockBro, home">
            <Wordmark className="[&_span]:text-secondary" />
          </Link>
          <p className="max-w-sm text-night-muted">A puzzle platformer about blocks.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-col gap-2 sm:items-end">
            {FOOTER_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="rounded-sm font-semibold underline underline-offset-4">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={SOURCE_URL} className="rounded-sm font-semibold underline underline-offset-4">
                Source code
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto max-w-6xl px-4 pb-8 text-sm text-night-muted sm:px-6">
        The game’s code is open source under the{" "}
        <a href={LICENSE_URL} className="rounded-sm underline underline-offset-4">
          GNU AGPL-3.0
        </a>
        . Art and fonts carry their own licences, listed on the{" "}
        <Link href="/credits" className="rounded-sm underline underline-offset-4">
          credits page
        </Link>
        .
      </p>
    </footer>
  );
}
