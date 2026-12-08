import { describe, expect, it } from "vitest";
import { formatJson } from "../src/format-json.ts";

describe("formatJson", () => {
  it("puts each row on its own line and small values on one line", () => {
    const text = formatJson({
      format: 1,
      rows: ["#..#", "####"],
      spawn: [16, 32],
      keys: [{ at: [1, 2], number: 1 }],
      gates: [],
    });
    expect(text).toBe(
      [
        "{",
        '  "format": 1,',
        '  "rows": [',
        '    "#..#",',
        '    "####"',
        "  ],",
        '  "spawn": [16, 32],',
        '  "keys": [{ "at": [1, 2], "number": 1 }],',
        '  "gates": []',
        "}",
        "",
      ].join("\n"),
    );
    expect(JSON.parse(text)).toEqual({
      format: 1,
      rows: ["#..#", "####"],
      spawn: [16, 32],
      keys: [{ at: [1, 2], number: 1 }],
      gates: [],
    });
  });

  it("breaks lines that would pass 100 columns", () => {
    const blocks = [...Array(12).keys()].map((index) => [index * 1000, index * 1000]);
    const text = formatJson({ blocks });
    expect(text.split("\n").every((line) => line.length <= 100)).toBe(true);
    expect(text).toContain('  "blocks": [\n    [0, 0],\n    [1000, 1000],');
  });

  it("writes null and nested objects", () => {
    expect(formatJson({ levels: { dawn: { exits: [null, "end"] } } })).toBe(
      '{\n  "levels": {\n    "dawn": { "exits": [null, "end"] }\n  }\n}\n',
    );
  });
});
