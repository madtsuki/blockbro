import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { contactEmail, SOURCE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };

/** How long runs that are neither a personal best nor on a leaderboard are kept. */
const RUN_RETENTION_DAYS = 90;

/**
 * Plain-language privacy policy. It describes the game as designed (AGENTS.md §1.7, docs/GDD.md
 * §0 and §13); review it with someone qualified before launch and whenever what is stored changes.
 */
export default function PrivacyPage() {
  const contact = contactEmail();
  return (
    <Prose>
      <h1>Privacy</h1>
      <p className="text-muted-foreground">Last updated: 7 December 2026</p>
      <p>
        The short version: you can play without telling us who you are. There are no ads and no tracking cookies, and
        what we keep about your runs holds no personal data.
      </p>

      <h2>Your player id</h2>
      <p>
        When you first play online, the game gives you a player id: a random code that doesn’t say who you are. We
        never ask for your real name or email address to play.
      </p>

      <h2>Guest accounts and your recovery code</h2>
      <ul>
        <li>
          Your account starts as a guest account. The game keeps a device token in your browser’s storage on this
          device, which is how it knows you next time.
        </li>
        <li>
          We also give you a recovery code. If your browser’s storage is cleared, or you move to another device, the
          code gets your account back. Keep it somewhere safe and don’t share it: anyone with it can use your account.
        </li>
      </ul>

      <h2>Your runs</h2>
      <p>
        When you finish a level, the game sends us its run log: which buttons were held on each frame, the level, your
        time and the game version. Run logs hold no personal data. We use them to check that times are real, to show
        replays, and to reproduce bugs you report.
      </p>

      <h2>What anyone can see</h2>
      <p>
        Your display name is public: the game makes one up for you, and you can change it. It shows on the leaderboards
        next to your best times, and on your player page with your player level, XP, the date you started and your
        stats (adventures and levels finished, your best adventure time). The recording of each level run a leaderboard
        can list (the buttons you pressed, tick by tick, and the game version and platform) is public too, so other
        players can race it as a ghost. Nothing else about you is shown.
      </p>

      <h2>What stays on your device</h2>
      <p>
        Your options, key bindings, chosen character and your best run of each level (for its ghost) are saved in your
        browser on this device only. We never receive them.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your personal bests and runs on a leaderboard: for as long as they stand.</li>
        <li>Every other run, and bug reports: {RUN_RETENTION_DAYS} days, then deleted.</li>
        <li>Your player id and account: until you ask us to erase them.</li>
      </ul>

      <h2>Erasing your data</h2>
      <p>
        You can ask us to erase everything tied to your player id: your account, runs, times and leaderboard places.
        Send us your player id, which the game shows in its options, and we’ll delete it all.
      </p>

      <h2>No ads, no tracking</h2>
      <p>
        BlockBro shows no ads and uses no tracking or advertising cookies. We don’t sell or share your data. Our hosting
        provider keeps standard request logs, such as IP addresses, for a short time to keep the site running and
        secure.
      </p>

      <h2>Contact</h2>
      {contact ? (
        <p>
          Privacy questions and erasure requests: <a href={`mailto:${contact}`}>{contact}</a>.
        </p>
      ) : (
        <p>
          For privacy questions and erasure requests, use the contact details on our{" "}
          <a href={SOURCE_URL}>project page</a>.
        </p>
      )}
    </Prose>
  );
}
