import { expect, test } from "./fixtures.ts";
import { button, expectResult, logIn, pickVideo, revealTopic } from "./steps.ts";

test("keeps the video when the upload breaks off, and sends it again", async ({ page }) => {
  await logIn(page);
  const topic = await revealTopic(page);
  await pickVideo(page);

  await page.route("**/api/attempts/*", (route) => route.abort("connectionreset"), { times: 1 });
  await button(page, "Beküldöm").click();
  await expect(page.getByText("Megszakadt a feltöltés, de a videód megvan.")).toBeVisible();

  await button(page, "Újraküldöm").click();
  await expectResult(page, topic);
});

test("says when the analysis failed, and analyses the kept video again", async ({
  page,
  server,
}) => {
  server.reply.httpStatus = 503;
  await logIn(page);
  const topic = await revealTopic(page);
  await pickVideo(page);
  await button(page, "Beküldöm").click();

  await expect(page.getByRole("heading", { name: "Nem sikerült az elemzés" })).toBeVisible();
  await expect(page.getByText("/ 100")).toBeHidden();

  server.reply.httpStatus = undefined;
  await button(page, "Újra elemzem").click();
  await expectResult(page, topic);
});
