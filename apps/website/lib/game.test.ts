import { describe, expect, it } from "vitest";
import { availabilityFromStatus, checkGameAvailability } from "./game";

describe("availabilityFromStatus", () => {
  it("reads success as ready, 404 as missing and anything else as an error", () => {
    expect(availabilityFromStatus(200)).toBe("ready");
    expect(availabilityFromStatus(204)).toBe("ready");
    expect(availabilityFromStatus(404)).toBe("missing");
    expect(availabilityFromStatus(500)).toBe("error");
    expect(availabilityFromStatus(403)).toBe("error");
  });
});

describe("checkGameAvailability", () => {
  it("asks for the export's index.html without caching", async () => {
    const calls: [RequestInfo | URL, RequestInit | undefined][] = [];
    const fetcher: typeof fetch = async (input, init) => {
      calls.push([input, init]);
      return new Response(null, { status: 200 });
    };
    expect(await checkGameAvailability(fetcher)).toBe("ready");
    expect(calls).toEqual([["/play/index.html", { method: "HEAD", cache: "no-store" }]]);
  });

  it("reports a missing export", async () => {
    const fetcher: typeof fetch = async () => new Response(null, { status: 404 });
    expect(await checkGameAvailability(fetcher)).toBe("missing");
  });

  it("reports a network failure as an error", async () => {
    const fetcher: typeof fetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await checkGameAvailability(fetcher)).toBe("error");
  });
});
