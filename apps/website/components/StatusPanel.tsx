import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatusPanelProps {
  readonly title: string;
  readonly children?: ReactNode;
  /** A button or link that gets the player going again. */
  readonly action?: ReactNode;
  /** Something is happening: shows a bouncing block and tells screen readers to wait. */
  readonly busy?: boolean;
  readonly tone?: "neutral" | "error";
}

/** The loading, empty and error states of a view, read out by screen readers when they change. */
export function StatusPanel({ title, children, action, busy = false, tone = "neutral" }: StatusPanelProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-busy={busy}
      className={cn(
        "mx-4 flex w-full max-w-md flex-col items-center gap-4 rounded-lg border-thick border-border p-8 text-center shadow-lg",
        tone === "error" ? "bg-destructive-surface text-foreground" : "bg-card text-card-foreground",
      )}
    >
      {busy ? (
        <span
          aria-hidden
          className="size-10 animate-bounce rounded-sm border-thick border-border bg-wood motion-reduce:animate-none"
        />
      ) : null}
      <h2 className={cn("text-2xl font-bold", tone === "error" && "text-destructive")}>{title}</h2>
      {children ? <p className={cn("text-lg", tone === "neutral" && "text-muted-foreground")}>{children}</p> : null}
      {action}
    </div>
  );
}
