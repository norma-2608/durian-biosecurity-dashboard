import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The "@/*" alias matches tsconfig.json; it is set here by hand
// so no extra plugin is needed.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
