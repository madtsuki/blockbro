import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

/** Whether this build includes the game (scripts/copy-game.mjs found a web export). */
const hasGame = existsSync(fileURLToPath(new URL("../public/play/index.html", import.meta.url)));

test("the home page says what the game is and leads to it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BlockBro");
  await expect(page.getByRole("img", { name: /Key 1: vermilion circle/ })).toBeVisible();
  await page.getByRole("link", { name: "Play now" }).first().click();
  await expect(page).toHaveURL(/\/play$/);
});

test("the footer leads to the credits and privacy pages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Credits and licences" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Credits and licences");
  await expect(page.getByText("SIL Open Font License")).toBeVisible();
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy");
  await expect(page.getByText(/90 days/)).toBeVisible();
});

test("keyboard users can skip to the content", async ({ page }) => {
  await page.goto("/credits");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
});

test("an unknown page says so and offers the way home", async ({ page }) => {
  const response = await page.goto("/no-such-level");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This door leads nowhere");
});

test("the play page starts the game, or says it is not here yet", async ({ page, request }) => {
  await page.goto("/play");
  await expect(page.getByRole("link", { name: "Play", exact: true })).toHaveAttribute("aria-current", "page");
  if (!hasGame) {
    await expect(page.getByRole("heading", { name: "BlockBro isn’t here yet" })).toBeVisible();
    return;
  }
  await page.getByRole("button", { name: /Click to play/ }).click();
  const frame = page.locator('iframe[title="BlockBro"]');
  await expect(frame).toHaveAttribute("src", "/play/index.html");
  await expect(page.locator('[data-status="playing"]')).toBeVisible({ timeout: 60_000 });
  await expect(frame).toBeFocused();
  const entry = await request.get("/play/index.html");
  expect(entry.headers()["cache-control"]).toBe("no-cache");
});

test("the leaderboards page lists every board, and says when the server is away", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Leaderboards" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Leaderboards");
  const boards = page.getByRole("navigation", { name: "Boards" });
  await expect(boards.getByRole("link", { name: "Adventure: Dawn to The End" })).toHaveAttribute("aria-current", "page");
  await boards.getByRole("link", { name: "Dawn", exact: true }).click();
  await expect(page).toHaveURL(/board=dawn/);
  await expect(page.getByRole("heading", { level: 2, name: "Dawn" })).toBeVisible();
  if (!process.env.BLOCKBRO_API_URL) {
    await expect(
      page.getByRole("alert").filter({ hasText: "can’t reach the game server" }),
    ).toBeVisible();
  }
});

test("a player page that cannot exist is a 404", async ({ page }) => {
  const response = await page.goto("/players/not-a-player");
  expect(response?.status()).toBe(404);
});
