import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carScreen, pointerFor, pose, pullForRange, unlockFor } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });
test("Von zwei Runden zählt die bessere, auch im neuen Tab", async ({ page, context }) => {
  await unlockFor(page, "prallhof");
  await page.goto("/examples/restwert/");
  const board = page.getByRole("dialog", { name: "Carambolide" });
  await expect(board).toBeVisible();
  const info = board.locator("#bahninfo");
  const play = board.getByRole("button", { name: "Bahn spielen" });
  const prall = board.locator('[data-course="prallhof"]');
  await prall.click();
  await play.click();
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  async function flick(dx: number, dy: number, distance = Math.hypot(dx, dy)) {
    const origin = await carScreen(page);
    const point = await pointerFor(page, true, origin.x, origin.y);
    const pull = (pullForRange(distance) * scale) / Math.hypot(dx, dy);
    await point("start");
    await point("move", origin.x - dx * pull, origin.y - dy * pull);
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  }
  await imZielhof(page);
  const start = await pose(page);
  // One flick from the yard is four under par and earns two stars, short of the loop line's gold; the second round
  // banks its way to gold in three flicks, and the better round counts.
  await flick(1, -0.46, 308);
  await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).click();
  await expect(info.locator('[data-earned="true"]')).toHaveCount(2);
  await expect(info).toContainText(/Bestwert [\d.]+/);
  await prall.click();
  await play.click();
  await flick(101, 39);
  const mid = await pose(page);
  await flick(266 - mid.x, start.y - 5 - mid.y);
  await page.getByRole("button", { name: "Zur Bahntafel", exact: true }).click();
  await expect(info.locator('[data-earned="true"]')).toHaveCount(3);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/examples/restwert/");
  await fresh.getByRole("button", { name: "Prallhof, 3 von 3 Sternen" }).click();
  const saved = fresh.locator("#bahninfo");
  await expect(saved.locator('[data-earned="true"]')).toHaveCount(3);
  await expect(saved).toContainText(/Bestwert [\d.]+/);
  await fresh.getByRole("button", { name: "Übungshof, 1 von 3 Sternen" }).click();
  await expect(saved.locator('[data-earned="true"]')).toHaveCount(1);
});

test("Die lange Bahn lässt Bestmarken und Sterne des alten Hofs im Speicher", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("restwert:hof:bestmarke", "2");
    localStorage.setItem("restwert:club:hof:2:x", "1");
  });
  await page.goto("/examples/restwert/");
  const card = page.locator("#bahninfo");
  await expect(card).toBeVisible();
  await expect(card).not.toContainText("Bestmarke 2");
  await expect(card.locator('[data-earned="true"]')).toHaveCount(0);
  expect(
    await page.evaluate(() => [
      sessionStorage.getItem("restwert:hof:bestmarke"),
      localStorage.getItem("restwert:club:hof:2:x"),
    ]),
  ).toEqual(["2", "1"]);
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
    await expect(loading.locator("img")).toHaveJSProperty("naturalWidth", 810);
    await expect(loading.locator("img")).toHaveJSProperty("naturalHeight", 1440);
    // Keep an actual model pending past the minimum title time.
    await page.waitForTimeout(2550);
    await expect(loading).toBeVisible();
    expect(await loading.locator("progress").evaluate((bar: HTMLProgressElement) => bar.value)).toBeLessThan(
      1,
    );
  } finally {
    resume();
  }
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(loading).toBeHidden();
});

// The title never shows in a fallback font: until its font has loaded it stands there invisible (Stefan,
// 6 December 2026).
test("Der Titel des Ladebilds erscheint erst in seiner eigenen Schrift", async ({ page }) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/bangers-latin-400-normal[^/]*\.woff2(?:\?.*)?$/, async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/examples/restwert/", { waitUntil: "domcontentloaded" });
  const titel = page.locator(".ladestand b");
  try {
    await expect(titel).toBeVisible();
    await page.waitForTimeout(600);
    // Through the browser itself: Playwright's own screenshots wait for the fonts.
    const cdp = await page.context().newCDPSession(page),
      box = (await titel.boundingBox())!,
      bild = async () =>
        (
          await cdp.send("Page.captureScreenshot", {
            clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 },
          })
        ).data;
    const davor = await bild();
    await titel.evaluate((b: HTMLElement) => (b.style.visibility = "hidden"));
    const ohne = await bild();
    await titel.evaluate((b: HTMLElement) => (b.style.visibility = ""));
    expect(davor === ohne, "the title is drawn while its font has not arrived").toBe(true);
  } finally {
    resume();
  }
  await expect.poll(() => page.evaluate(() => document.fonts.check('400 20px "Bangers Titel"'))).toBe(true);
});

test("Die Hochformatkarte hält beide Halte und den Abschlag auf dem Bildschirm", async ({ page }) => {
  await unlockFor(page, "prallhof");
  await page.goto("/examples/restwert/");
  const board = page.getByRole("dialog");
  const map = board.locator(".landschaft");
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(map).toHaveJSProperty("naturalWidth", 810);
    await expect(map).toHaveJSProperty("naturalHeight", 1440);
    for (const id of ["hof", "prallhof"]) {
      const stop = board.locator('[data-course="' + id + '"]');
      await expect(stop).toBeInViewport({ ratio: 1 });
      await stop.tap();
      await expect(stop).toHaveAttribute("aria-pressed", "true");
      await expect(board.locator("#abschlag")).toBeInViewport({ ratio: 1 });
    }
  }
  await page.setViewportSize({ width: 640, height: 360 });
  await expect(map).toHaveJSProperty("naturalWidth", 1344);
  await expect(map).toHaveJSProperty("naturalHeight", 896);
  await board.getByRole("button", { name: "Bahn spielen" }).tap();
  await expect(page.locator("#bahn")).toHaveText("Prallhof");
});
