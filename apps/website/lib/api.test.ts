import { describe, expect, it, vi } from "vitest";
import { adventureLeaderboardResponseSchema } from "@blockbro/contracts";
import { apiBase, getFromApi, pageQuery, PAGE_SIZE } from "./api";

const PLAYER = { id: "0b8a3e8e-5f8e-4c35-9d43-3b6f0b0f5a11", displayName: "Mo" };
const ENTRY = {
  place: 1,
  player: PLAYER,
  ticks: 3690,
  runId: "6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f",
  status: "unverified",
  achievedAt: "2026-12-07T12:00:00.000Z",
};

function answering(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

describe("apiBase", () => {
  it("trims the URL and its trailing slashes; empty is unset", () => {
    expect(apiBase(" https://api.test/ ")).toBe("https://api.test");
    expect(apiBase("")).toBeUndefined();
    expect(apiBase(undefined)).toBeUndefined();
  });
});

describe("pageQuery", () => {
  it("turns a page into a limit and offset", () => {
    expect(pageQuery(1)).toBe(`limit=${PAGE_SIZE}&offset=0`);
    expect(pageQuery(3)).toBe(`limit=${PAGE_SIZE}&offset=${2 * PAGE_SIZE}`);
    expect(pageQuery(-1)).toBe(`limit=${PAGE_SIZE}&offset=0`);
  });
});

describe("getFromApi", () => {
  const path = "/v1/leaderboards/adventure";
  const schema = adventureLeaderboardResponseSchema;

  it("is offline without a server", async () => {
    const fetcher = answering(200, {});
    expect(await getFromApi(path, schema, fetcher, undefined)).toEqual({ ok: false, reason: "offline" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns an answer the contracts accept", async () => {
    const fetcher = answering(200, { entries: [ENTRY], total: 1, me: null });
    const answer = await getFromApi(path, schema, fetcher, "https://api.test");
    expect(answer.ok && answer.data.entries[0]?.player.displayName).toBe("Mo");
    expect(fetcher).toHaveBeenCalledWith("https://api.test/v1/leaderboards/adventure", expect.anything());
  });

  it("refuses an answer the contracts do not", async () => {
    const fetcher = answering(200, { entries: [{ ...ENTRY, ticks: "fast" }], total: 1, me: null });
    expect(await getFromApi(path, schema, fetcher, "https://api.test")).toEqual({ ok: false, reason: "error" });
  });

  it("tells not found from other failures", async () => {
    expect(await getFromApi(path, schema, answering(404, {}), "https://api.test")).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await getFromApi(path, schema, answering(503, {}), "https://api.test")).toEqual({
      ok: false,
      reason: "error",
    });
    const down = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await getFromApi(path, schema, down, "https://api.test")).toEqual({ ok: false, reason: "offline" });
  });
});
