import { expect, test, type Page } from "@playwright/test";
import { collectErrors, pointerFor, pose } from "./spieltest";

async function driver(page: Page, touch: boolean) {
  const box = (await page.locator("canvas").boundingBox())!;
  const x = box.x + box.width * 0.6,
    y = box.y + box.height * 0.55;
  const point = await pointerFor(page, touch, x, y);
  async function flick(dx: number, dy: number, distance = Math.hypot(dx, dy)) {
    const scale = ((3 + 87 * Math.sqrt(distance / 360)) * box.width) / 320 / Math.hypot(dx, dy);
    await point("start");
    await point("move", x - scale * dx, y - scale * dy);
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  }
  async function aim(px: number, py: number) {
    const car = await pose(page);
    await flick(px - car.x, py - car.y);
  }
  return { flick, aim };
}

for (const touch of [false, true]) {
  test(
    "Die Clubrunde zählt drei Abholungen bis zur Scorekarte mit " + (touch ? "Finger" : "Maus"),
    async ({ page }, info) => {
      await page.setViewportSize(touch ? { width: 375, height: 667 } : { width: 960, height: 600 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/");
      const press = async (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      await expect(page.getByRole("button", { name: "Clubrunde starten" })).toBeVisible({ timeout: 2000 });
      await press("#clubrunde-start");
      const { aim, flick } = await driver(page, touch);
      const start = await pose(page);
      await flick(0, 1, 160);
      await expect(page.locator("#shot-note")).toContainText("Aus");
      await press("#spielmenue summary");
      await press("#restart");
      await aim(252, start.y - 40);
      await expect(page.locator("#rundenzahl")).toHaveText("1");
      await press("#wechsel");
      if (touch) {
        const prall = await pose(page);
        await flick(101, 39);
        await aim(266, prall.y - 5);
      } else await flick(1, -0.46, 308);
      await expect(page.locator("#rundenzahl")).toHaveText(touch ? "2" : "1");
      await press("#wechsel");
      const dock = await pose(page);
      await aim(255, dock.y);
      await expect(page.locator("#shot-note")).toContainText("Rampe frei");
      await aim(255, dock.y);
      const card = page.locator("#clubkarte-ergebnis");
      await expect(card).toBeVisible();
      await expect(card).toContainText(touch ? "5 Schnipper" : "4 Schnipper");
      await expect(card).toContainText("6 / 9");
      for (const name of ["Übungshof", "Prallhof", "Verladeplatz"]) await expect(card).toContainText(name);
      await page.screenshot({ path: info.outputPath("scorekarte.png") });
      if (touch) {
        await page.setViewportSize({ width: 568, height: 320 });
        await expect(page.locator("#club-ergebnis")).toBeInViewport({ ratio: 1 });
        await page.screenshot({ path: info.outputPath("scorekarte-quer.png") });
        await page.setViewportSize({ width: 375, height: 667 });
      }
      await press("#club-ergebnis");
      await expect(page.locator("#clubhaus")).toBeVisible();
      await page.reload();
      await expect(page.locator(".gesamt")).toContainText("6 / ");
      await press("#clubrunde-start");
      await press("#spielmenue summary");
      await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).click();
      await page.locator('[data-course="verladeplatz"]').click();
      await press("#abschlag");
      await aim(255, dock.y);
      await expect(page.locator("#shot-note")).toContainText("Rampe frei");
      await aim(255, dock.y);
      await expect(page.locator("#ergebnis")).toBeVisible();
      await expect(card).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
}
test.use({ hasTouch: true });
