import { cn } from "@/lib/utils";

/** "BlockBro" in the brand font, "Bro" in cap red, like the store icon's two lines. */
export function Wordmark({ className }: { readonly className?: string }) {
  return (
    <span className={cn("font-bold tracking-tight", className)}>
      Block<span className="text-primary">Bro</span>
    </span>
  );
}
