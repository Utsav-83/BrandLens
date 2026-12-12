import { configDefaults, defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    globals: true,
    environment: "jsdom",
    testTimeout: 20000,
    include: ["tests/a11y/**/*.test.tsx"],
    setupFiles: ["./tests/a11y/setup.ts"],
  },
  resolve: {
    alias: {
      "@/generated/prisma": path.resolve(process.cwd(), "src/generated/prisma/client.ts"),
      "@": path.resolve(process.cwd(), "src"),
    },
  },
});