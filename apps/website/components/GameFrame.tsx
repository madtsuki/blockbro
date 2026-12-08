"use client";

import { Play, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IdleBro } from "@/components/IdleBro";
import { IdleStrip } from "@/components/IdleStrip";
import { StatusPanel } from "@/components/StatusPanel";
import { Button } from "@/components/ui/button";
import { type Shot, type Strip, focusPosition } from "@/lib/art";
import { checkGameAvailability, unlockAudio } from "@/lib/game";
import { GAME_ENTRY } from "@/lib/routes";

/**
 * - `checking`: asking whether this build includes the game (loading)
 * - `missing`: it does not (empty)
 * - `error`: the question failed (error)
 * - `ready`: the click-to-play gate
 * - `starting`: the game's frame is loading behind a message
 * - `playing`: the game fills the area (success)
 */
type FrameStatus = "checking" | "missing" | "error" | "ready" | "starting" | "playing";

/** The game's pictures for the screen before it starts (lib/art.ts); null draws the stand-ins. */
export interface FrameArt {
  /** A level, dimmed behind the messages. */
  readonly backdrop: Shot;
  /** BlockBro breathing above "Click to play". */
  readonly idle: Strip;
}

/**
 * The /play area: finds the web export, waits for a click (which also lets the browser play
 * sound), then shows the game full-size in a same-origin frame and gives it the keyboard.
 * Every state fills the same box, so nothing around it moves.
 */
export function GameFrame({ art }: { readonly art: FrameArt | null }) {
  const [status, setStatus] = useState<FrameStatus>("checking");
  const [attempt, setAttempt] = useState(0);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let cancelled = false;
    void checkGameAvailability().then((availability) => {
      if (!cancelled) {
        setStatus(availability);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setStatus("checking");
    setAttempt((count) => count + 1);
  };

  const start = () => {
    unlockAudio();
    setStatus("starting");
  };

  const showFrame = status === "starting" || status === "playing";

  return (
    <div className="night relative size-full overflow-hidden" data-status={status}>
      {showFrame ? (
        <iframe
          ref={frameRef}
          src={GAME_ENTRY}
          title="BlockBro"
          allow="autoplay; fullscreen; gamepad"
          className="absolute inset-0 size-full border-0"
          onLoad={() => {
            setStatus("playing");
            frameRef.current?.focus();
          }}
        />
      ) : null}
      {status === "playing" || art === null ? null : (
        <>
          <Image
            src={art.backdrop.src}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: focusPosition(art.backdrop) }}
          />
          <div className="absolute inset-0 bg-night/70" />
        </>
      )}
      {status === "playing" ? null : (
        <div className="absolute inset-0 flex items-center justify-center">
          <Overlay status={status} art={art} onRetry={retry} onStart={start} />
        </div>
      )}
    </div>
  );
}

interface OverlayProps {
  readonly status: Exclude<FrameStatus, "playing">;
  readonly art: FrameArt | null;
  readonly onRetry: () => void;
  readonly onStart: () => void;
}

function Overlay({ status, art, onRetry, onStart }: OverlayProps) {
  switch (status) {
    case "checking":
      return <StatusPanel busy title="Getting the game ready…" />;
    case "starting":
      return <StatusPanel busy title="Loading BlockBro…" />;
    case "missing":
      return (
        <StatusPanel
          title="BlockBro isn’t here yet"
          action={
            <Button asChild variant="outline">
              <Link href="/">Back to the home page</Link>
            </Button>
          }
        >
          We’re still building the browser version. Check back soon!
        </StatusPanel>
      );
    case "error":
      return (
        <StatusPanel
          tone="error"
          title="We couldn’t load the game"
          action={
            <Button variant="outline" onClick={onRetry}>
              <RotateCcw aria-hidden />
              Try again
            </Button>
          }
        >
          Check your connection, then try again.
        </StatusPanel>
      );
    case "ready":
      return (
        <button
          type="button"
          onClick={onStart}
          className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-4 outline-offset-[-8px]"
        >
          {art === null ? <IdleBro scale={10} /> : <IdleStrip strip={art.idle} className="h-48" />}
          <span className="inline-flex h-20 items-center gap-3 rounded-lg border-thick border-border bg-primary px-10 text-3xl font-bold text-primary-foreground shadow-lg transition-[translate,box-shadow] group-hover:-translate-y-0.5 group-hover:shadow-xl group-active:translate-y-0.5 group-active:shadow-md motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
            <Play aria-hidden className="size-8" fill="currentColor" />
            Click to play
          </span>
          <span className="text-lg text-night-muted">Sound turns on when you start</span>
        </button>
      );
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}
