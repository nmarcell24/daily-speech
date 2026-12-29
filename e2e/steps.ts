import type { Page } from "@playwright/test";
import { expect, PASSWORD } from "./fixtures.ts";

export const button = (page: Page, name: string) => page.getByRole("button", { name });

export async function logIn(page: Page) {
  await page.goto("/");
  await page.getByLabel("Jelszó").fill(PASSWORD);
  await button(page, "Belépek").click();
  await expect(button(page, "Mutasd a mai témát")).toBeVisible();
}

/** Opens the topic screen and returns the topic. */
export async function revealTopic(page: Page): Promise<string> {
  await button(page, "Mutasd a mai témát").click();
  await expect(page.getByText("A mai témád")).toBeVisible();
  return page.getByRole("heading", { level: 1 }).innerText();
}

export async function pickVideo(page: Page) {
  await page.getByLabel("Meglévő videót választok").setInputFiles("e2e/speech.webm");
  await expect(page.getByRole("heading", { name: "Nézd vissza" })).toBeVisible();
}

export async function expectResult(page: Page, topic: string) {
  await expect(page.getByRole("heading", { name: "Összpontszám" })).toBeVisible();
  await expect(page.getByText("70 / 100")).toBeVisible();
  await expect(page.getByText(topic)).toBeVisible();
}
