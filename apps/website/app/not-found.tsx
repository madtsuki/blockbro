import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Sprite } from "@/components/Sprite";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <Sprite name="doorClosed" scale={10} alt="" />
        <h1 className="text-3xl font-bold sm:text-4xl">This door leads nowhere</h1>
        <p className="max-w-md text-lg text-muted-foreground">
          We couldn’t find that page. It may have moved, or the link may be wrong.
        </p>
        <Button asChild size="lg">
          <Link href="/">Back to the home page</Link>
        </Button>
      </main>
      <SiteFooter />
    </>
  );
}
