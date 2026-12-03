import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Chỉ cần khi chạy migrate/generate; build không chạm DB.
    url: process.env.DATABASE_URL ?? "postgresql://cola:doi-mat-khau-o-day@localhost:5432/cola_thinking",
  },
});
