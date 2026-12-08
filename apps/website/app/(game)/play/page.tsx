import type { Metadata } from "next";
import { GameFrame } from "@/components/GameFrame";
import { readSiteArt } from "@/lib/read-art";

export const metadata: Metadata = { title: "Play" };

export default function PlayPage() {
  const art = readSiteArt();
  return (
    <>
      <h1 className="sr-only">Play BlockBro</h1>
      <GameFrame art={art === null ? null : { backdrop: art.hero, idle: art.idle }} />
    </>
  );
}
