import { ANALYSIS } from "../tests/server/fake-gemini.ts";
import { expect, test } from "./fixtures.ts";
import { button, expectResult, logIn, pickVideo, revealTopic } from "./steps.ts";

test("goes from login to a second result, the history and deletion", async ({ page, server }) => {
  await logIn(page);
  await expect(page.getByText("Most erre figyelj")).toBeHidden();

  const first = await revealTopic(page);
  await button(page, "Másik témát kérek").click();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(first);
  await expect(button(page, "Másik témát kérek")).toBeHidden();
  const topic = await page.getByRole("heading", { level: 1 }).innerText();
  await pickVideo(page);
  await button(page, "Beküldöm").click();
  await expectResult(page, topic);
  await expect(page.getByText("Amire most figyeltél")).toBeHidden();
  await button(page, "Kész").click();

  await expect(page.getByText("Most erre figyelj")).toBeVisible();
  await expect(page.getByRole("heading", { name: ANALYSIS.focus.title })).toBeVisible();

  const focusReview = { example: "0:30", comment: "Volt zárómondatod.", verdict: "achieved" };
  server.reply.text = JSON.stringify({ ...ANALYSIS, focusReview });
  await revealTopic(page);
  await expect(page.getByText(`Erre figyelj: ${ANALYSIS.focus.title}`)).toBeVisible();
  await pickVideo(page);
  await button(page, "Beküldöm").click();
  await expectResult(page, topic);
  await expect(page.getByText(`${ANALYSIS.focus.title}: Sikerült`)).toBeVisible();
  await expect(page.getByText("Ugyanannyi, mint legutóbb.")).toBeVisible();
  await button(page, "Kész").click();

  await button(page, "Előzmények").click();
  const items = page.getByRole("listitem").filter({ hasText: topic });
  await expect(items).toHaveCount(2);
  await items.first().getByRole("button").click();
  await button(page, "Elemzés törlése").click();
  await button(page, "Igen, törlöm").click();
  await expect(page.getByRole("heading", { name: "Előzmények" })).toBeVisible();
  await expect(items).toHaveCount(1);
});
