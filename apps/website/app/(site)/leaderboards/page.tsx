import type { Metadata } from "next";
import Link from "next/link";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { StatusPanel } from "@/components/StatusPanel";
import { Button } from "@/components/ui/button";
import { getAdventureBoard, getLevelBoard, PAGE_SIZE } from "@/lib/api";
import {
  ADVENTURE_BOARD,
  boardChoices,
  boardHref,
  chooseBoard,
  choosePage,
  pageCount,
  UNAVAILABLE_MESSAGES,
} from "@/lib/boards";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Leaderboards",
  description: "The fastest BlockBro players: the whole adventure from Dawn to The End, and every level.",
};

type SearchParams = Record<string, string | string[] | undefined>;

/** The adventure board and one board per level, each player's best time, 50 to a page. */
export default async function LeaderboardsPage({ searchParams }: { readonly searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const board = chooseBoard(params.board);
  const page = choosePage(params.page);
  const answer = board.id === ADVENTURE_BOARD ? await getAdventureBoard(page) : await getLevelBoard(board.id, page);
  const pages = answer.ok ? pageCount(answer.data.total, PAGE_SIZE) : 1;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">Leaderboards</h1>
        <p className="max-w-3xl text-lg text-muted-foreground">
          Each player’s best time, counted in the game’s own ticks: the whole adventure from Dawn to The End, or one
          level at a time.
        </p>
      </header>
      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        <nav aria-label="Boards" className="md:w-64 md:shrink-0">
          <ul className="flex flex-wrap gap-2 md:flex-col md:gap-1">
            {boardChoices().map((choice) => {
              const current = choice.id === board.id;
              return (
                <li key={choice.id}>
                  <Link
                    href={boardHref(choice.id)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "block rounded-md px-3 py-1.5 font-semibold underline-offset-4 hover:underline",
                      current && "bg-secondary text-secondary-foreground",
                    )}
                  >
                    {choice.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <section aria-labelledby="board-title" className="flex flex-1 flex-col items-center gap-6">
          <h2 id="board-title" className="self-start text-2xl font-bold">
            {board.name}
          </h2>
          {!answer.ok ? (
            <StatusPanel title={UNAVAILABLE_MESSAGES[answer.reason].title} tone="error">
              {UNAVAILABLE_MESSAGES[answer.reason].text}
            </StatusPanel>
          ) : answer.data.entries.length === 0 ? (
            <StatusPanel
              title="No times yet"
              action={
                <Button asChild>
                  <Link href="/play">Be the first</Link>
                </Button>
              }
            >
              {page > 1 ? "This page is past the end of the board." : "Nobody has a time here yet."}
            </StatusPanel>
          ) : (
            <>
              <LeaderboardTable caption={`${board.name}: best times`} entries={answer.data.entries} />
              {pages > 1 ? (
                <nav aria-label="Pages" className="flex items-center gap-4">
                  {page > 1 ? (
                    <Button asChild variant="outline">
                      <Link href={boardHref(board.id, page - 1)}>Previous</Link>
                    </Button>
                  ) : null}
                  <span className="font-semibold">
                    Page {page} of {pages}
                  </span>
                  {page < pages ? (
                    <Button asChild variant="outline">
                      <Link href={boardHref(board.id, page + 1)}>Next</Link>
                    </Button>
                  ) : null}
                </nav>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
