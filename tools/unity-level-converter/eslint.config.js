// ESLint for the converter. It mirrors .agents/rules/typescript.md until packages/config provides
// the shared configuration.
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["node_modules/", "dist/"] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: { allowDefaultProject: ["eslint.config.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "id-length": ["error", { min: 2, properties: "never" }],
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: null, leadingUnderscore: "forbid", trailingUnderscore: "forbid" },
        { selector: "typeLike", format: ["PascalCase"] },
      ],
      "@typescript-eslint/explicit-member-accessibility": ["error", { accessibility: "no-public" }],
      "@typescript-eslint/consistent-type-definitions": ["error", "interface"],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "TSEnumDeclaration", message: "Use an as-const object and derive the union." },
        { selector: "ExportDefaultDeclaration", message: "Use named exports." },
        { selector: "PrivateIdentifier", message: "Use the private modifier." },
      ],
    },
  },
  {
    files: ["eslint.config.js"],
    rules: { "no-restricted-syntax": "off" },
  },
);
