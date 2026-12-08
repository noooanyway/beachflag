import { defineConfig, devices } from "@playwright/test";
const target = process.env.E2E_DATABASE_URL ? new URL(process.env.E2E_DATABASE_URL) : null;
if (!target || !["localhost", "127.0.0.1"].includes(target.hostname) ||
  !target.searchParams.get("schema")?.startsWith("beachflag_e2e_test_") || process.env.DATABASE_URL !== process.env.E2E_DATABASE_URL) {
  throw new Error("Executa pnpm test:e2e para usar uma base isolada.");
}
export default defineConfig({
  testDir: "./tests/e2e", timeout: 60_000, expect: { timeout: 15_000 },
  fullyParallel: false, workers: 1, retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3101", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "pnpm dev --hostname 127.0.0.1 --port 3101", url: "http://127.0.0.1:3101/api/beaches", reuseExistingServer: false, timeout: 120_000 }
});
