import { expect, test } from "./fixtures.ts";
import { button, logIn, revealTopic } from "./steps.ts";

test("moves between the main pages, and hides the menu during a practice", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "Főmenü" });
  const current = menu.locator('[aria-current="page"]');
  await page.goto("/");
  await expect(button(page, "Belépek")).toBeVisible();
  await expect(menu).toBeHidden();

  await logIn(page);
  await expect(current).toHaveText("Főoldal");

  await button(page, "Előzmények").click();
  await expect(page.getByRole("heading", { name: "Előzmények" })).toBeVisible();
  await expect(current).toHaveText("Előzmények");

  await button(page, "Szempontok").click();
  await expect(page.getByRole("heading", { name: "Szempontok" })).toBeVisible();
  await expect(current).toHaveText("Szempontok");
  await page.getByText("Testtartás", { exact: true }).click();
  await expect(page.getByText("Végig nyugodt, nyitott és magabiztos jelenlét.")).toBeVisible();
  await expect(menu).toBeInViewport({ ratio: 1 });

  await button(page, "Előzmények").click();
  await expect(page.getByRole("heading", { name: "Előzmények" })).toBeInViewport();

  await button(page, "Főoldal").click();
  await revealTopic(page);
  await expect(menu).toBeHidden();
});
