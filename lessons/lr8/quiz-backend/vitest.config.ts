import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    fileParallelism: false,
    include: ["src/**/*.test.ts", "src/**/*.unit.test.ts", "src/**/*.feature.test.ts"],
    setupFiles: ["tests/setup/test-env.ts", "tests/setup/test-db.ts"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.ts"],
    },
  },
});
