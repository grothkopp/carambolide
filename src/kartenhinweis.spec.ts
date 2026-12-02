import type { Locator } from "@playwright/test";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors } from "./spieltest";

test.use({ viewport: { width: 667, height: 375 }, hasTouch: true });
test("Im Querformat zählt die Weltkarte ihre verdeckten Halte oben und unten", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/");
  await page.getByRole("button", { name: "Welten", exact: true }).tap();
  const atlas = page.getByRole("dialog", { name: "Weltkarten" });
  const sichtbar = () =>
    atlas.locator(".kartenfenster").evaluate((fenster) => {
      const r = fenster.getBoundingClientRect();
      return [...fenster.querySelectorAll("button")].flatMap((b, i) => {
        const s = b.getBoundingClientRect();
        return s.top >= r.top && s.bottom <= r.bottom ? [i] : [];
      });
    });
  const zahl = async (marke: Locator) =>
    (await marke.isVisible()) ? Number((await marke.innerText()).replace(/\D/g, "")) : 0;
  const oben = atlas.locator(".karten-mehr.oben"),
    unten = atlas.locator(".karten-mehr.unten");
  await expect(oben).toBeVisible();
  expect((await sichtbar()).length + (await zahl(oben)) + (await zahl(unten))).toBe(5);
  await atlas.locator(".kartenfenster").evaluate((fenster) => fenster.scrollTo(0, 0));
  await expect(oben).toBeHidden();
  await expect.poll(async () => (await sichtbar()).length + (await zahl(unten))).toBe(5);
  expect(await zahl(unten)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
