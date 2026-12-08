import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusPanel } from "@/components/StatusPanel";
import { getPlayer } from "@/lib/api";
import { formatTicks, isPlayerId, UNAVAILABLE_MESSAGES } from "@/lib/boards";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { readonly params: Params }): Promise<Metadata> {
  const { id } = await params;
  const answer = isPlayerId(id) ? await getPlayer(id) : undefined;
  return { title: answer?.ok ? answer.data.displayName : "Player" };
}

/** A player's public page: name, player level and XP, and their stats. */
export default async function PlayerPage({ params }: { readonly params: Params }) {
  const { id } = await params;
  if (!isPlayerId(id)) {
    notFound();
  }
  const answer = await getPlayer(id);
  if (!answer.ok && answer.reason === "not_found") {
    notFound();
  }
  if (!answer.ok) {
    return (
      <div className="flex justify-center px-4 py-16">
        <StatusPanel title={UNAVAILABLE_MESSAGES[answer.reason].title} tone="error">
          {UNAVAILABLE_MESSAGES[answer.reason].text}
        </StatusPanel>
      </div>
    );
  }
  const player = answer.data;
  const { stats } = player;
  const levelXp = player.xp - player.levelStartXp;
  const levelSpan = Math.max(1, player.levelEndXp - player.levelStartXp);
  const since = new Date(player.createdAt).toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" });
  const rows: [string, string][] = [
    ["Adventures finished", String(stats.adventuresCompleted)],
    ["Adventures started", String(stats.adventuresStarted)],
    ["Best adventure", stats.bestAdventureTicks === null ? "None yet" : formatTicks(stats.bestAdventureTicks)],
    ["Levels cleared", String(stats.levelsCleared)],
    ["Level runs played", String(stats.levelRunsUploaded)],
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold break-words sm:text-4xl">{player.displayName}</h1>
        <p className="text-lg text-muted-foreground">Playing since {since}</p>
      </header>
      <section aria-labelledby="level-title" className="space-y-3 rounded-lg border-thick border-border bg-card p-6 shadow-md">
        <h2 id="level-title" className="text-2xl font-bold">
          Player level {player.level}
        </h2>
        <progress
          className="h-6 w-full accent-[var(--color-primary)]"
          value={levelXp}
          max={levelSpan}
          aria-label={`${levelXp} of ${levelSpan} XP to the next level`}
        />
        <p className="text-lg">{player.xp} XP in all</p>
      </section>
      <section aria-labelledby="stats-title" className="space-y-3">
        <h2 id="stats-title" className="text-2xl font-bold">
          Stats
        </h2>
        <dl className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-2 text-lg">
          {rows.map(([name, value]) => (
            <div key={name} className="contents">
              <dt>{name}</dt>
              <dd className="text-right font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p>
        <Link href="/leaderboards" className="rounded-sm font-semibold text-link underline underline-offset-4">
          Back to the leaderboards
        </Link>
      </p>
    </div>
  );
}
