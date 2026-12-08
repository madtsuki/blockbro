import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Sprite } from "@/components/Sprite";
import { Button } from "@/components/ui/button";
import { readSiteArt } from "@/lib/read-art";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  const door = readSiteArt()?.doorPicture;
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        {door === undefined ? (
          <Sprite name="doorClosed" scale={10} alt="" />
        ) : (
          <Image src={door.src} alt="" width={door.width} height={door.height} className="h-48 w-auto" />
        )}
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
