---
description: TypeScript standards for the server, the website, shared packages and repo tools
globs: "apps/server/**/*.ts,apps/website/**/*.{ts,tsx},packages/**/*.{ts,tsx},tools/**/*.ts"
alwaysApply: false
paths:
  - "apps/server/**/*.ts"
  - "apps/website/**/*.{ts,tsx}"
  - "packages/**/*.{ts,tsx}"
  - "tools/**/*.ts"
---

# TypeScript

Carried over from Kensai's standards. ESLint and `tsc` enforce what they can; the rest is review.

## Forbidden

1. `any`. Use `unknown` and narrow it.
2. `as` assertions on data that came from outside (HTTP bodies, the database, `JSON.parse`, env).
   Parse it with a Zod schema at the boundary instead. `as const` is fine.
3. Single-letter names (`index`, `item`, `key`, not `i`, `x`, `k`).
4. `_` prefixes or suffixes on identifiers.
5. The `public` modifier and `#private` fields; use `private`.
6. Default exports, except where a framework requires them (Next.js `page.tsx`, `layout.tsx`,
   route segment config).
7. TypeScript `enum`; use an `as const` object and derive the union.

## Types

- Discriminated unions for state; make impossible states unrepresentable.
- `interface` for object shapes, `type` for unions, intersections and mapped types.
- Derive types from their source (`z.infer`, Drizzle's `$inferSelect`, `Pick`, `Omit`) instead of
  writing them twice.
- `readonly` on fields never reassigned after construction.
- A `switch` over a union ends in a `never` check.

## Naming

| Style | For |
| --- | --- |
| `UpperCamelCase` | Classes, interfaces, types |
| `lowerCamelCase` | Variables, functions, methods, properties |
| `CONSTANT_CASE` | Module-level constants and `as const` value maps |

Acronyms are words (`loadHttpUrl`). No type prefixes (`IUser`).

## Compiler baseline

`packages/config/tsconfig.base.json` sets `strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `noFallthroughCasesInSwitch`, `noUnusedLocals`,
`noUnusedParameters` and `noImplicitReturns`. Packages extend it and do not loosen it.

## Tests

Vitest. A bug fix comes with the test that would have caught it.
