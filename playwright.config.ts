import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 240_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5173",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"] },
    trace: "off",
  },
  projects: [
    { name: "desktop", testIgnore: /(mobile|tap)\.spec\.ts/, use: { viewport: { width: 1280, height: 720 } } },
    { name: "mobile-landscape", testMatch: /(mobile|tap)\.spec\.ts/, use: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } },
    { name: "mobile-portrait", testMatch: /(mobile|tap)\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "ipad-landscape", testMatch: /(mobile|tap)\.spec\.ts/, use: { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true } },
  ],
  webServer: { command: "npm run dev -- --port 5173", url: "http://localhost:5173", reuseExistingServer: true, timeout: 120_000 },
});
