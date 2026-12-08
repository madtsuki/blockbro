import { defineConfig } from "drizzle-kit";

// Generate only: `pnpm --filter @blockbro/db generate --name <what changed>` writes a reviewed SQL
// migration to migrations/. Never `drizzle-kit push` against a shared database.
export default defineConfig({
  schema: "./src/schema.ts",
  out: "./migrations",
  dialect: "postgresql",
});
