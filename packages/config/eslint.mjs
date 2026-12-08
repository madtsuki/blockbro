import js from "@eslint/js";
import { globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

/**
 * Shared lint rules for every TypeScript package (.agents/rules/typescript.md). Type-aware, so
 * each package passes its own directory:
 *
 *   export default defineConfig([...baseConfig(import.meta.dirname)]);
 *
 * @param {string} tsconfigRootDir the package directory, where its tsconfig.json lives
 */
export function baseConfig(tsconfigRootDir) {
  return [
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        // 1. No `any`.
        "@typescript-eslint/no-explicit-any": "error",
        // 2. No `as` assertions (`as const` is still allowed): parse outside data with Zod.
        "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
        "@typescript-eslint/no-non-null-assertion": "error",
        // 3. No single-letter names.
        "id-length": ["error", { min: 2, properties: "never" }],
        // 4. No `_` prefixes or suffixes; names follow the naming table.
        "@typescript-eslint/naming-convention": [
          "error",
          {
            selector: "default",
            format: ["camelCase"],
            leadingUnderscore: "forbid",
            trailingUnderscore: "forbid",
          },
          {
            selector: "variable",
            format: ["camelCase", "UPPER_CASE"],
            leadingUnderscore: "forbid",
            trailingUnderscore: "forbid",
          },
          { selector: "typeLike", format: ["PascalCase"] },
          { selector: "import", format: null },
          // Object keys mirror outside formats (JSON files, HTTP headers, Postgres columns).
          { selector: ["objectLiteralProperty", "typeProperty"], format: null },
        ],
        // 5. No `public` modifier; `private` instead of `#private`.
        "@typescript-eslint/explicit-member-accessibility": [
          "error",
          { accessibility: "no-public" },
        ],
        // 6. No default exports (tool configs are exempt below).
        "no-restricted-exports": [
          "error",
          { restrictDefaultExports: { direct: true, named: true, defaultFrom: true, namedFrom: true, namespaceFrom: true } },
        ],
        // 7. No TypeScript enums; and no `#private` fields (rule 5).
        "no-restricted-syntax": [
          "error",
          { selector: "TSEnumDeclaration", message: "Use an `as const` object and derive the union." },
          { selector: "PrivateIdentifier", message: "Use the `private` modifier." },
        ],
        "@typescript-eslint/consistent-type-definitions": ["error", "interface"],
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/switch-exhaustiveness-check": "error",
        "@typescript-eslint/no-unused-vars": "error",
        eqeqeq: "error",
      },
    },
    {
      // Plain JavaScript (scripts, configs) is linted without type information.
      files: ["**/*.{js,mjs,cjs}"],
      ...tseslint.configs.disableTypeChecked,
      languageOptions: {
        ...tseslint.configs.disableTypeChecked.languageOptions,
        globals: { console: "readonly", fetch: "readonly", process: "readonly", URL: "readonly" },
      },
    },
    {
      // Tool configs require default exports.
      files: ["**/*.config.{ts,mjs,js}"],
      rules: { "no-restricted-exports": "off" },
    },
    globalIgnores(["dist/**", "coverage/**", ".turbo/**", "node_modules/**"]),
  ];
}
