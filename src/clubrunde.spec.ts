import { spieleAnfahrt } from "./hofprobe";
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

async function spieleVerladeplatz(page: Page, touch: boolean, aim: (x: number, y: number) => Promise<void>) {
  const anlaufDock = await spieleAnfahrt(page, touch);
  const dock = await pose(page);
  await aim(255, dock.y);
  await expect(page.locator("#shot-note")).toContainText("Rampe frei");
  await aim(255, dock.y);
  return anlaufDock;
}

for (const touch of [false, true]) {
  test(
    "Die Clubrunde zählt drei Abholungen bis zur Scorekarte mit " + (touch ? "Finger" : "Maus"),
    async ({ page }, info) => {
      test.setTimeout(100_000);
      await page.setViewportSize(touch ? { width: 375, height: 667 } : { width: 960, height: 600 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/");
      const press = async (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      await expect(page.getByRole("button", { name: "Clubrunde starten" })).toBeVisible({ timeout: 2000 });
      await press("#clubrunde-start");
      const { aim, flick } = await driver(page, touch);
      const tee = await pose(page);
      await flick(1, 0, 20);
      expect((await pose(page)).x).toBeGreaterThan(tee.x + 12);
      await press("#spielmenue summary");
      await press("#restart");
      const hof = await spieleAnfahrt(page, touch);
      const start = await pose(page);
      await aim(252, start.y - 40);
      await expect(page.locator("#rundenzahl")).toHaveText(String(hof + 1));
      await press("#wechsel");
      const anlaufPrall = await spieleAnfahrt(page, touch);
      if (touch) {
        const prall = await pose(page);
        await flick(101, 39);
        await aim(266, prall.y - 5);
      } else await flick(1, -0.46, 308);
      await expect(page.locator("#rundenzahl")).toHaveText(String(anlaufPrall + (touch ? 2 : 1)));
      await press("#wechsel");
      const anlaufDock = await spieleVerladeplatz(page, touch, aim);
      const card = page.locator("#clubkarte-ergebnis");
      await expect(card).toBeVisible();
      const shots = hof + anlaufPrall + anlaufDock + (touch ? 5 : 4);
      await expect(card).toContainText(`${shots} Schnipper`);
      await expect(card).toContainText(touch ? "7 / 9" : "6 / 9");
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
      await expect(page.locator(".gesamt")).toContainText(touch ? "7 / " : "6 / ");
      await press("#clubrunde-start");
      await press("#spielmenue summary");
      await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).click();
      await page.locator('[data-course="verladeplatz"]').click();
      await press("#abschlag");
      await spieleVerladeplatz(page, touch, aim);
      await expect(page.locator("#ergebnis")).toBeVisible();
      await expect(card).toBeHidden();
      expect(errors).toEqual([]);
    },
  );
}
test.use({ hasTouch: true });
