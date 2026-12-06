import { expect, test, type Page } from "@playwright/test";
import { imZielhof } from "./hofprobe";
import { collectErrors, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ hasTouch: true });

// Records the synthesized accents the yard plays, with their step: the combo rings up with its number of tricks.
const hinhoeren = (page: Page) =>
  page.evaluate(`(() => {
    const a = ${yard}.audio, fx = a.fx.bind(a);
    window.klaenge = [];
    a.fx = (kind, step) => { window.klaenge.push([kind, step]); fx(kind, step); };
  })()`);
const kasse = (page: Page) =>
  page.evaluate<number[]>(`window.klaenge.filter(([kind]) => kind === "kombo").map(([, step]) => step)`);

async function open(page: Page, id: string) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1500);
}

// From the tee of Dust Bowl this flick wrecks the barricade and takes the banked turn at the first switchback.
// `weit` is the range the flick is pulled for: touchShot scales a pull by the window's width, which a wide window's
// 270 px cap on a full pull turns into a stronger flick.
for (const { weit, ...viewport } of [
  { width: 320, height: 568, weit: 240 },
  { width: 1280, height: 800, weit: 165 },
])
  test(`Ein Schnipper durch Bande und Schrott wird zur Kombo (${viewport.width} px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors = collectErrors(page);
    await open(page, "staubtrichter");
    const combo = page.locator("#kombo"),
      total = page.locator("#bahnpunkte");
    await expect(total).toHaveText("0");
    await hinhoeren(page);
    // Strong enough for the banked turn, short of the loop on the next diagonal.
    const ziel = await page.evaluate<{ x: number; y: number }>(`(() => {
      const [a, b] = ${yard}.bahn.punkte, l = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: a.x + ((b.x - a.x) / l) * ${weit}, y: a.y + ((b.y - a.y) / l) * ${weit} };
    })()`);
    await (
      await touchShot(page)
    )(ziel.x, ziel.y);
    await expect(combo.locator(".tricks")).toContainText("Banked Turn");
    await expect(combo.locator(".tricks")).toContainText("Crunch");
    const landed = await page.evaluate<number>(`${yard}.fx.combo.total`);
    expect(landed).toBeGreaterThanOrEqual(300);
    await expect(combo.locator(".wert")).toHaveText("+" + landed.toLocaleString("en"));
    await expect(total).toHaveText(landed.toLocaleString("en"));
    const tricks = await kasse(page);
    expect(tricks).toHaveLength(1);
    expect(tricks[0]).toBeGreaterThanOrEqual(2);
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
    await hinhoeren(page);
    await (
      await touchShot(page)
    )(262, baseline);
    await expect(page.locator("#kombo .wert")).toHaveText("Bail!");
    await expect(page.locator("#bahnpunkte")).toHaveText("0");
    await page.waitForFunction(`${yard}.speed === 0`);
    expect(await kasse(page)).toEqual([]);
  });
});
