// Kensai's shared lint rules (its packages/config/eslint.mjs) and its website overrides, kept here
// until the shared packages/config exists.
import { defineConfig, globalIgnores } from "eslint/config";
import nextConfig from "eslint-config-next";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextConfig,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-unused-vars": "error",
      "import/no-default-export": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSEnumDeclaration",
          message: "Use an `as const` object and derive the union (.agents/rules/typescript.md).",
        },
      ],
      // App Router only: there is no pages/ directory.
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  {
    // Next.js and tool configs require default exports.
    files: [
      "app/**/page.tsx",
      "app/**/layout.tsx",
      "app/**/not-found.tsx",
      "app/**/error.tsx",
      "app/**/global-error.tsx",
      "app/**/loading.tsx",
      "app/**/opengraph-image.tsx",
      "app/**/twitter-image.tsx",
      "app/**/apple-icon.tsx",
      "app/**/icon.tsx",
      "*.config.{ts,mjs,js}",
    ],
    rules: {
      "import/no-default-export": "off",
    },
  },
  globalIgnores([
    ".next/**",
    ".turbo/**",
    "out/**",
    "build/**",
    "dist/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "public/play/**",
    "next-env.d.ts",
    "node_modules/**",
  ]),
]);
