import { expect, test, type Page } from "@playwright/test";
import { imZielhof } from "./hofprobe";
import { collectErrors, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ hasTouch: true });

async function open(page: Page, id: string) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1500);
}

// From the tee of Dust Bowl this flick wrecks the barricade and banks through the first switchback.
for (const viewport of [
  { width: 320, height: 568 },
  { width: 1280, height: 800 },
])
  test(`Ein Schnipper durch Bande und Schrott wird zur Kombo (${viewport.width} px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors = collectErrors(page);
    await open(page, "staubtrichter");
    const combo = page.locator("#kombo"),
      total = page.locator("#bahnpunkte");
    await expect(total).toHaveText("0");
    await (
      await touchShot(page)
    )(421, 578);
    await expect(combo.locator(".tricks")).toContainText(/Bank|Carom/);
    await expect(combo.locator(".tricks")).toContainText("Crunch");
    const landed = await page.evaluate<number>(`${yard}.fx.combo.total`);
    expect(landed).toBeGreaterThanOrEqual(300);
    await expect(combo.locator(".wert")).toHaveText("+" + landed.toLocaleString("en"));
    await expect(total).toHaveText(landed.toLocaleString("en"));
    // Readable and clear of the instruments.
    const value = await combo.locator(".wert").boundingBox();
    const header = await page.locator(".instrumente").boundingBox();
    expect(value!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
    expect(value!.x).toBeGreaterThanOrEqual(0);
    expect(value!.x + value!.width).toBeLessThanOrEqual(viewport.width);
    expect(
      await combo.locator(".wert").evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
    ).toBeGreaterThanOrEqual(26);
    await page.evaluate(`${yard}.restart(); void 0`);
    await expect(total).toHaveText("0");
    expect(errors).toEqual([]);
  });

test.describe("bei einer Panne", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });
  test("geht die laufende Kombo verloren", async ({ page }) => {
    await page.goto("/examples/restwert/?bahn=staubtrichter");
    await imZielhof(page);
    const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
    await page.evaluate(`${yard}.fx.combo.trick("sprung"); void 0`);
    await (
      await touchShot(page)
    )(262, baseline);
    await expect(page.locator("#kombo .wert")).toHaveText("Bail!");
    await expect(page.locator("#bahnpunkte")).toHaveText("0");
  });
});
