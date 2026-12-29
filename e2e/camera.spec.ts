import { expect, test } from "./fixtures.ts";
import { button, expectResult, logIn, revealTopic } from "./steps.ts";

test("records a speech with the camera after the countdown", async ({ page, server }) => {
  // Lets the test skip the countdown and most of the speech.
  await page.clock.install();
  await logIn(page);
  const topic = await revealTopic(page);

  await page.clock.fastForward(31_000);
  await expect(button(page, "Felvétel indítása")).toBeEnabled();
  await expect(page.getByText(topic)).toBeVisible();
  await button(page, "Felvétel indítása").click();
  // The recorder needs some real time to produce a picture.
  await page.waitForTimeout(1500);
  await page.clock.fastForward(61_000);
  await expect(page.getByText("Megvan az 1 perc.")).toBeVisible();
  await button(page, "Felvétel befejezése").click();

  await expect(page.getByRole("heading", { name: "Nézd vissza" })).toBeVisible();
  const recorded = () =>
    page.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth);
  await expect.poll(recorded).toBeGreaterThan(0);
  await button(page, "Beküldöm").click();

  await expectResult(page, topic);
  const question = server.requests.find(({ path }) => path.includes("/interactions"));
  expect(question?.body).toContain(topic);
});
