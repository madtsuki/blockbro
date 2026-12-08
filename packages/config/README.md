# @blockbro/config

Shared tooling config for the TypeScript packages, carried over from Kensai's
`packages/config`:

- `@blockbro/config/tsconfig.base.json`: the compiler baseline from
  [.agents/rules/typescript.md](../../.agents/rules/typescript.md) (`strict`,
  `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noFallthroughCasesInSwitch`,
  `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`) for Node 22 ESM (`NodeNext`).
  Packages extend it and do not loosen it.
- `@blockbro/config/eslint`: `baseConfig(dir)`, type-aware ESLint flat config enforcing the
  forbidden list in the same rule file (no `any`, no `as`, no single-letter names, no `_`
  affixes, no `public` or `#private`, no default exports, no `enum`).

```js
// eslint.config.mjs in a package
import { defineConfig } from "eslint/config";
import { baseConfig } from "@blockbro/config/eslint";

export default defineConfig([...baseConfig(import.meta.dirname)]);
```
