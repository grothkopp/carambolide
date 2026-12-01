import { expect, test } from "@playwright/test";
import { pointerFor, pose } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });
test("Zwei Runden sammeln drei Sterne, auch im neuen Tab", async ({ page, context }) => {
  await page.goto("/examples/restwert/");
  const board = page.getByRole("dialog", { name: "Kaputt Country Club" });
  await expect(board).toBeVisible({ timeout: 1800 });
  const info = board.locator("#bahninfo");
  const play = board.getByRole("button", { name: "Bahn spielen" });
  const prall = board.locator('[data-course="prallhof"]');
  await prall.click();
  await play.click();
  const box = (await page.locator("canvas").boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2,
    scale = box.width / 320;
  const point = await pointerFor(page, true, x, y);
  async function flick(dx: number, dy: number, distance = Math.hypot(dx, dy)) {
    const pull = ((3 + 87 * Math.sqrt(distance / 360)) * scale) / Math.hypot(dx, dy);
    await point("start");
    await point("move", x - dx * pull, y - dy * pull);
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  }
  const start = await pose(page);
  await flick(101, 39);
  const mid = await pose(page);
  await flick(266 - mid.x, start.y - 5 - mid.y);
  await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).click();
  await expect(info.locator('[data-earned="true"]')).toHaveCount(2);
  await expect(info).toContainText("Bestmarke 2");
  await prall.click();
  await play.click();
  await flick(1, -0.46, 308);
  await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).click();
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/examples/restwert/");
  await fresh.getByRole("button", { name: "Prallhof, 3 von 3 Sternen" }).click();
  const saved = fresh.locator("#bahninfo");
  await expect(saved.locator('[data-earned="true"]')).toHaveCount(3);
  await expect(saved).toContainText("Bestmarke 1");
  await fresh.getByRole("button", { name: "Übungshof, 0 von 3 Sternen" }).click();
  await expect(saved.locator('[data-earned="true"]')).toHaveCount(0);
});

test("Die Bahntafel übernimmt eine bestehende Sitzungsbestmarke", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("restwert:hof:bestmarke", "2"));
  await page.goto("/examples/restwert/");
  const card = page.locator("#bahninfo");
  await expect(card).toContainText("Bestmarke 2");
  await expect(card.locator('[data-earned="true"]')).toHaveCount(2);
});

test("Das Comic-Ladebild bleibt bis zum Eintreffen der Spielmodelle sichtbar", async ({ page }) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/bergehof[^/]*\.bin(?:\?.*)?$/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/examples/restwert/", { waitUntil: "domcontentloaded" });
  const loading = page.locator("#ladebild");
  try {
    await expect(loading).toBeVisible();
    await expect(loading.locator("img")).toHaveJSProperty("naturalWidth", 1152);
  } finally {
    resume();
  }
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(loading).toBeHidden();
});
