/** Finding the game's web export and starting it from the /play page. Browser code. */

import { GAME_ENTRY } from "./routes";

/** Whether the web export can be loaded: `missing` before a build includes it. */
export type GameAvailability = "ready" | "missing" | "error";

/** What a response for the export's index.html says about the export. */
export function availabilityFromStatus(status: number): GameAvailability {
  if (status >= 200 && status < 300) {
    return "ready";
  }
  return status === 404 ? "missing" : "error";
}

/** Asks the server whether the export is there, without downloading it. */
export async function checkGameAvailability(fetcher: typeof fetch = fetch): Promise<GameAvailability> {
  try {
    const response = await fetcher(GAME_ENTRY, { method: "HEAD", cache: "no-store" });
    return availabilityFromStatus(response.status);
  } catch {
    return "error";
  }
}

/**
 * Plays a silent sample inside the player's click. Browsers only let a page make sound after a
 * click or key press; doing it here, before the game's frame exists, lets the same-origin frame
 * (allowed `autoplay`) start its sound without waiting for a second click.
 */
export function unlockAudio(): void {
  if (typeof AudioContext === "undefined") {
    return;
  }
  const context = new AudioContext();
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 1, context.sampleRate);
  source.connect(context.destination);
  source.start();
  void context
    .resume()
    .catch(() => undefined)
    .finally(() => void context.close());
}
