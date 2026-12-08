// Kensai's shared lint rules (its packages/config/eslint.mjs) without the Next.js plugins, which
// this package does not need. Moves to the shared packages/config once it exists.
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-unused-vars": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "ExportDefaultDeclaration", message: "Use named exports (.agents/rules/typescript.md)." },
        {
          selector: "TSEnumDeclaration",
          message: "Use an `as const` object and derive the union (.agents/rules/typescript.md).",
        },
      ],
    },
  },
  {
    // Tool configs require default exports.
    files: ["*.config.{ts,mjs,js}"],
    rules: { "no-restricted-syntax": "off" },
  },
  globalIgnores(["generated/**", "coverage/**", "node_modules/**"]),
]);
