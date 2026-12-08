import { defineConfig } from "eslint/config";
import { baseConfig } from "@blockbro/config/eslint";

export default defineConfig([...baseConfig(import.meta.dirname)]);
