import "@blockbro/brand/fonts.css";
import "./globals.css";
import { COLORS } from "@blockbro/brand";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { siteUrl } from "@/lib/site";

/** Share cards come from the opengraph-image and twitter-image files next to each page. */
export const metadata: Metadata = {
  metadataBase: siteUrl(),
  applicationName: "BlockBro",
  title: { default: "BlockBro", template: "%s · BlockBro" },
  description:
    "A puzzle platformer about blocks. Carry them, throw them, stack them and climb to the key, then pick a door. Plays in your browser.",
  openGraph: { type: "website", siteName: "BlockBro", locale: "en" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: COLORS.background,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border-thick focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:font-semibold focus:shadow-md"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
