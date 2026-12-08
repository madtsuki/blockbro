import { KEYS } from "@blockbro/brand";
import { Play } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { IdleBro } from "@/components/IdleBro";
import { IdleStrip } from "@/components/IdleStrip";
import { KeyBadge } from "@/components/KeyBadge";
import { Sprite, type SpriteName } from "@/components/Sprite";
import { Button } from "@/components/ui/button";
import { type SiteArt, focusPosition } from "@/lib/art";
import { readSiteArt } from "@/lib/read-art";
import { cn } from "@/lib/utils";

/** Every drawn stand-in on the page shares one pixel size, so they look like one game. */
const PIXEL_SCALE = 12;

interface Step {
  /** The screenshot from the game (lib/art.ts). */
  readonly shot: "grab" | "climb" | "door";
  /** The drawn stand-in without it. */
  readonly sprite: SpriteName;
  /** Things that stand on the ground sit at the bottom of the picture. */
  readonly grounded: boolean;
  readonly title: string;
  readonly text: string;
}

const STEPS: readonly Step[] = [
  {
    shot: "grab",
    sprite: "blockCrate",
    grounded: true,
    title: "Grab a block",
    text: "Pick up a crate and throw it. Run to throw it far, jump to throw it high, or stand still to drop it at your feet.",
  },
  {
    shot: "climb",
    sprite: "key",
    grounded: false,
    title: "Stack and climb",
    text: "Pile the blocks up and stand on them to reach the key. If a key falls somewhere you can’t reach, restart in a single press.",
  },
  {
    shot: "door",
    sprite: "doorClosed",
    grounded: true,
    title: "Pick a door",
    text: "Carry the key to a door it opens. Each door leads to a different level, so every run takes its own path to the end.",
  },
];

const TAGLINE = "Carry it. Throw it. Stack it. Climb it.";
const PITCH =
  "A puzzle platformer about blocks. Build your way up to the key, then pick a door: each one leads to a different level. Every level is timed, so there’s always a faster way through.";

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

/** The game's own level behind the pitch, BlockBro standing in it, like a title screen. */
function SceneHero({ art }: { readonly art: SiteArt }) {
  return (
    <section className="relative isolate overflow-hidden border-b-thick border-border bg-accent">
      <Image
        src={art.hero.src}
        alt="BlockBro standing between two crates in a forest level, a door on either side"
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover"
        style={{ objectPosition: focusPosition(art.hero) }}
      />
      {/* Below lg the pitch sits on top and the scene shows underneath; from lg, beside it. */}
      <div className="mx-auto flex max-w-6xl flex-col px-4 pt-8 pb-60 sm:px-6 lg:min-h-[40rem] lg:justify-center lg:py-12">
        <div className="max-w-lg space-y-5">
          <h1 className="outlined-text text-4xl font-bold tracking-tight text-card sm:text-5xl">
            Block<span className="text-primary">Bro</span>
          </h1>
          <div className="space-y-4 rounded-lg border-thick border-border bg-card p-6 shadow-lg sm:p-8">
            <p className="text-2xl font-semibold">{TAGLINE}</p>
            <p className="text-lg">{PITCH}</p>
            <div className="flex flex-col items-start gap-3 pt-2">
              <PlayButton />
              <p>Plays in your browser. No download.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The hero without the game's pictures: the drawn BlockBro on a crate. */
function DrawnHero() {
  return (
    <section className="border-b-thick border-border bg-accent px-4 pt-12 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-10 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl space-y-6 pb-12 text-center md:text-left">
          <h1 className="text-5xl font-bold tracking-tight">
            Block<span className="text-primary">Bro</span>
          </h1>
          <p className="text-2xl font-semibold">{TAGLINE}</p>
          <p className="text-lg">{PITCH}</p>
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
  );
}

function StepPicture({ step, art }: { readonly step: Step; readonly art: SiteArt | null }) {
  if (art !== null) {
    const shot = art[step.shot];
    return (
      <Image
        src={shot.src}
        alt=""
        width={shot.width}
        height={shot.height}
        sizes="(min-width: 768px) 33vw, 100vw"
        className="aspect-[3/2] w-full border-b-thick border-border object-cover"
        style={{ objectPosition: focusPosition(shot) }}
      />
    );
  }
  return (
    <div
      className={cn(
        "flex h-64 justify-center overflow-hidden border-b-thick border-border bg-muted",
        step.grounded ? "items-end" : "items-center",
      )}
    >
      <Sprite name={step.sprite} scale={PIXEL_SCALE} alt="" />
    </div>
  );
}

export default function HomePage() {
  const art = readSiteArt();
  return (
    <>
      {art === null ? <DrawnHero /> : <SceneHero art={art} />}

      <Section id="how-to-play" title="How to play">
        <ol className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col overflow-hidden rounded-lg border-thick border-border bg-card shadow-md"
            >
              <StepPicture step={step} art={art} />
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
          {art === null ? null : <IdleStrip strip={art.idle} className="h-32" />}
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
