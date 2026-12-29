import { defineConfig, devices } from "@playwright/test";

/** Each test starts its own server, see e2e/fixtures.ts. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  // The analysis waits for the fake Gemini, which the app only asks every few seconds.
  expect: { timeout: 20_000 },
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Pixel 7"],
        permissions: ["camera", "microphone"],
        launchOptions: {
          args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
        },
      },
    },
    // Only Chromium has a fake camera.
    { name: "webkit", testIgnore: "camera.spec.ts", use: { ...devices["iPhone 15"] } },
  ],
});
