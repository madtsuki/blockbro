import type { LeaderboardEntry } from "@blockbro/contracts";
import Link from "next/link";
import { formatTicks } from "@/lib/boards";

interface LeaderboardTableProps {
  /** Says what the table is, for screen readers. */
  readonly caption: string;
  readonly entries: readonly LeaderboardEntry[];
}

/** One page of a leaderboard: place, player (linking to their page) and best time. */
export function LeaderboardTable({ caption, entries }: LeaderboardTableProps) {
  return (
    <table className="w-full border-collapse overflow-hidden rounded-lg border-thick border-border bg-card text-left text-lg shadow-md">
      <caption className="sr-only">{caption}</caption>
      <thead className="bg-secondary text-secondary-foreground">
        <tr>
          <th scope="col" className="w-24 px-4 py-3 font-bold">
            Place
          </th>
          <th scope="col" className="px-4 py-3 font-bold">
            Player
          </th>
          <th scope="col" className="px-4 py-3 text-right font-bold">
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.runId} className="border-t-2 border-border">
            <td className="px-4 py-2 font-semibold tabular-nums">#{entry.place}</td>
            <td className="px-4 py-2">
              <Link
                href={`/players/${entry.player.id}`}
                className="rounded-sm font-semibold text-link underline underline-offset-4"
              >
                {entry.player.displayName}
              </Link>
            </td>
            <td className="px-4 py-2 text-right font-semibold tabular-nums">{formatTicks(entry.ticks)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
