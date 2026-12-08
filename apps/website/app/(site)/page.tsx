import { KEYS } from "@blockbro/brand";
import { Play } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { IdleBro } from "@/components/IdleBro";
import { KeyBadge } from "@/components/KeyBadge";
import { Sprite, type SpriteName } from "@/components/Sprite";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Every picture on the page shares one pixel size, so they look like one game. */
const PIXEL_SCALE = 12;

interface Step {
  readonly sprite: SpriteName;
  /** Things that stand on the ground sit at the bottom of the picture. */
  readonly grounded: boolean;
  readonly title: string;
  readonly text: string;
}

const STEPS: readonly Step[] = [
  {
    sprite: "blockCrate",
    grounded: true,
    title: "Grab a block",
    text: "Pick up a crate and throw it. Run to throw it far, jump to throw it high, or stand still to drop it at your feet.",
  },
  {
    sprite: "key",
    grounded: false,
    title: "Stack and climb",
    text: "Pile the blocks up and stand on them to reach the key. If a key falls somewhere you can’t reach, restart in a single press.",
  },
  {
    sprite: "doorClosed",
    grounded: true,
    title: "Pick a door",
    text: "Carry the key to a door it opens. Each door leads to a different level, so every run takes its own path to the end.",
  },
];

function PlayButton() {
  return (
    <Button asChild size="xl">
      <Link href="/play">
        <Play aria-hidden fill="currentColor" />
        Play now
      </Link>
    </Button>
  );
}

function Section({ id, title, children }: { readonly id?: string; readonly title: string; readonly children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="scroll-mt-4 px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        <h2 id={id ? `${id}-title` : undefined} className="text-3xl font-bold sm:text-4xl">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="border-b-thick border-border bg-accent px-4 pt-12 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl space-y-6 pb-12 text-center md:text-left">
            <h1 className="text-5xl font-bold tracking-tight">
              Block<span className="text-primary">Bro</span>
            </h1>
            <p className="text-2xl font-semibold">Carry it. Throw it. Stack it. Climb it.</p>
            <p className="text-lg">
              A puzzle platformer about blocks. Build your way up to the key, then pick a door: each one leads to a
              different level. Every level is timed, so there’s always a faster way through.
            </p>
            <div className="flex flex-col items-center gap-3 md:items-start">
              <PlayButton />
              <p>Plays in your browser. No download.</p>
            </div>
          </div>
          <div className="flex w-full justify-center overflow-hidden md:w-auto">
            <div className="flex flex-col items-center">
              {/* The feet overlap the crate's top by one pixel, so the two outlines meet. */}
              <IdleBro scale={PIXEL_SCALE} label="BlockBro, in a red cap, waiting on a crate" className="-mb-3" />
              <Sprite name="blockCrate" scale={PIXEL_SCALE} alt="" className="-mb-[3px]" />
            </div>
          </div>
        </div>
      </section>

      <Section id="how-to-play" title="How to play">
        <ol className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col overflow-hidden rounded-lg border-thick border-border bg-card shadow-md"
            >
              <div
                className={cn(
                  "flex h-64 justify-center overflow-hidden border-b-thick border-border bg-muted",
                  step.grounded ? "items-end" : "items-center",
                )}
              >
                <Sprite name={step.sprite} scale={PIXEL_SCALE} alt="" />
              </div>
              <div className="space-y-2 p-6">
                <h3 className="text-2xl font-bold">
                  <span className="mr-2 text-primary">{index + 1}.</span>
                  {step.title}
                </h3>
                <p className="text-lg text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="keys" title="Every key has a number and a shape">
        <p className="max-w-2xl text-lg">
          Keys and doors come in nine colours, and each one also carries its own number and shape. A door shows the
          keys that open it, so you never have to tell colours apart.
        </p>
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-9">
          {KEYS.map((key) => (
            <li key={key.number} className="flex flex-col items-center gap-2 rounded-lg bg-card p-3">
              <KeyBadge keyStyle={key} />
              <span className="text-sm font-semibold capitalize">{key.name}</span>
            </li>
          ))}
        </ul>
      </Section>

      <section className="border-y-thick border-border bg-secondary px-4 py-16 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">Beat the clock</h2>
          <p className="max-w-2xl text-lg">
            The timer starts with your first step and stops at the door. Find a faster route, shave off a jump, and
            your best times will go on the leaderboards, coming soon.
          </p>
          <PlayButton />
        </div>
      </section>
    </>
  );
}
