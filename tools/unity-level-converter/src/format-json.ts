/**
 * Stable, readable JSON: two-space indents, small objects and arrays on one line when they fit,
 * and the listed keys (a level's `rows`) always one element per line.
 */
export function formatJson(value: unknown, multilineKeys: ReadonlySet<string> = new Set(["rows"])): string {
  return `${render(value, "", undefined, multilineKeys)}\n`;
}

const MAX_WIDTH = 100;

function render(value: unknown, indent: string, key: string | undefined, multilineKeys: ReadonlySet<string>): string {
  if (value === null || typeof value !== "object") {
    return primitive(value);
  }
  const inner = `${indent}  `;
  const forceMultiline = key !== undefined && multilineKeys.has(key);
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    if (items.length === 0) {
      return "[]";
    }
    const inline = forceMultiline ? undefined : renderInline(items);
    if (inline !== undefined && indent.length + inline.length <= MAX_WIDTH) {
      return inline;
    }
    const lines = items.map((item) => `${inner}${render(item, inner, undefined, multilineKeys)}`);
    return `[\n${lines.join(",\n")}\n${indent}]`;
  }
  const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
  if (entries.length === 0) {
    return "{}";
  }
  const inline = forceMultiline ? undefined : renderInline(value);
  if (inline !== undefined && indent.length + inline.length <= MAX_WIDTH) {
    return inline;
  }
  const lines = entries.map(
    ([entryKey, entry]) => `${inner}${JSON.stringify(entryKey)}: ${render(entry, inner, entryKey, multilineKeys)}`,
  );
  return `{\n${lines.join(",\n")}\n${indent}}`;
}

/** JSON for a primitive; anything JSON cannot hold exactly (undefined, NaN, functions) is an error. */
function primitive(value: unknown): string {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error(`cannot write ${String(value)} as JSON`);
  }
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  throw new Error(`cannot write ${typeof value} as JSON`);
}

/** The one-line form of a value made only of primitives and primitive arrays, else undefined. */
function renderInline(value: unknown, depth = 0): string | undefined {
  if (value === null || typeof value !== "object") {
    return primitive(value);
  }
  if (depth > 2) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    const parts = items.map((item) => renderInline(item, depth + 1));
    return parts.every((part) => part !== undefined) ? `[${parts.join(", ")}]` : undefined;
  }
  const parts: string[] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (entry === undefined) {
      continue;
    }
    if (typeof entry === "object" && entry !== null && !Array.isArray(entry)) {
      return undefined;
    }
    const rendered = renderInline(entry, depth + 1);
    if (rendered === undefined) {
      return undefined;
    }
    parts.push(`${JSON.stringify(key)}: ${rendered}`);
  }
  return `{ ${parts.join(", ")} }`;
}
