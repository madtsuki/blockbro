import type { Metadata } from "next";
import { GameFrame } from "@/components/GameFrame";

export const metadata: Metadata = { title: "Play" };

export default function PlayPage() {
  return (
    <>
      <h1 className="sr-only">Play BlockBro</h1>
      <GameFrame />
    </>
  );
}
