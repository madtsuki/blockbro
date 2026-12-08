import type { ReactNode } from "react";

/** A readable column for text pages: headings, paragraphs, lists and links styled from the tokens. */
export function Prose({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 text-lg sm:px-6 [&_a]:rounded-sm [&_a]:font-semibold [&_a]:text-link [&_a]:underline [&_a]:underline-offset-4 [&_h1]:text-3xl [&_h1]:font-bold sm:[&_h1]:text-4xl [&_h2]:pt-6 [&_h2]:text-2xl [&_h2]:font-bold [&_li]:ml-6 [&_ul]:list-disc [&_ul]:space-y-2">
      {children}
    </div>
  );
}
