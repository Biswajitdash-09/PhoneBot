import path from "node:path";
import { defineConfig } from "vitest/config";

// Vitest runs the pure USSD, engine and token tests in Node; component tests can opt into jsdom per file.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    testTimeout: 15_000,
  },
});
