"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { HEADER_ITEMS, isCurrentPage, PLAY_ITEM } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** The header's links and the Play button; marks the page being shown. */
export function SiteNav() {
  const pathname = usePathname();
  const playIsCurrent = isCurrentPage(pathname, PLAY_ITEM.href);
  return (
    <nav aria-label="Main" className="flex items-center gap-2 sm:gap-4">
      <ul className="flex items-center gap-1 sm:gap-3">
        {HEADER_ITEMS.map((item) => {
          const current = isCurrentPage(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "rounded-sm px-2 py-1 text-base font-semibold whitespace-nowrap underline-offset-4 hover:underline",
                  current && "underline",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <Button asChild size="md">
        <Link href={PLAY_ITEM.href} aria-current={playIsCurrent ? "page" : undefined}>
          <Play aria-hidden fill="currentColor" />
          {PLAY_ITEM.label}
        </Link>
      </Button>
    </nav>
  );
}
