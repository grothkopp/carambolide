import { expect, test, type Page } from "./deutscher-spieltest";
import { anlauf } from "./anfahrten";
import { reihe } from "./abrissplan";
import { collectErrors, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

async function open(page: Page, id: string) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  return page.evaluate<number>(`${yard}.ground.height`);
}

test("Sechs Dinge in einem Schnipper buchstabieren KAPUTT und geben den Schnipper zurück", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const height = await open(page, "hof");
  const bahn = anlauf("hof", height);
  const flick = await touchShot(page);
  const [tee, bend] = bahn.punkte;
  await flick(tee.x + 0.55 * (bend.x - tee.x), tee.y + 0.55 * (bend.y - tee.y));
  await expect(page.locator("#strokes")).toHaveText("1");
  await expect(page.locator("#kaputt")).toHaveAttribute("data-stufe", "2");
  await expect(page.locator("#kaputt i.an")).toHaveCount(2);

  const pfosten = reihe(bahn),
    dx = (pfosten[5].x - pfosten[0].x) / 45,
    dy = (pfosten[5].y - pfosten[0].y) / 45;
  expect(await page.evaluate(`${yard}.wear.reihe.heil`)).toBe(6);
  await page.evaluate(
    `${yard}.car.setPosition(${pfosten[0].x - 28 * dx},${pfosten[0].y - 28 * dy}); ${yard}.view.shotStopped(); void 0`,
  );
  await page.waitForTimeout(900);
  await flick(pfosten[5].x + 40 * dx, pfosten[5].y + 40 * dy);
  expect(await page.evaluate(`${yard}.wear.reihe.heil`)).toBe(0);
  await expect(page.locator("#kaputt")).toHaveAttribute("data-stufe", "6");
  await expect(page.locator("#shot-note")).toHaveText("KAPUTT! Der Schnipper geht aufs Haus.");
  await expect(page.locator("#strokes")).toHaveText("1");

  await flick(pfosten[5].x + 44 * dx, pfosten[5].y + 44 * dy);
  await expect(page.locator("#kaputt")).toHaveAttribute("data-stufe", "0");
  await expect(page.locator("#strokes")).toHaveText("2");
  expect(errors).toEqual([]);
});

for (const id of ["stauholz", "raeumhof"])
  test(`${id}: Der Wagen fräst eine bleibende Schneise in die zugewachsene Bahn`, async ({ page }) => {
    const errors = collectErrors(page);
    const height = await open(page, id);
    const [tee, bend] = anlauf(id, height).punkte;
    const dicht = () => page.evaluate<number>(`${yard}.wear.dickicht.dicht`);
    const voll = await dicht();
    expect(voll).toBeGreaterThan(60);
    const flick = await touchShot(page);
    const weit = 110 / Math.hypot(bend.x - tee.x, bend.y - tee.y);
    await flick(tee.x + weit * (bend.x - tee.x), tee.y + weit * (bend.y - tee.y));
    const gelichtet = await dicht();
    expect(gelichtet).toBeLessThan(voll - 12);
    await expect(page.locator("#kaputt")).not.toHaveAttribute("data-stufe", "0");
    await page.evaluate(`${yard}.car.setPosition(${tee.x},${tee.y}); void 0`);
    await flick(tee.x + weit * (bend.x - tee.x), tee.y + weit * (bend.y - tee.y));
    expect(await dicht()).toBe(gelichtet);
    await page.evaluate(`${yard}.restart(); void 0`);
    expect(await dicht()).toBe(voll);
    expect(errors).toEqual([]);
  });

// In place of the painted cactus that stood on Loading Yard's shortcut, one of the row's cacti stands in the middle
// of its way, and a car across it breaks it (Stefan, 7 December 2026).
test("Auf der Abkürzung des Verladeplatzes steht ein Kaktus, den man umfährt", async ({ page }) => {
  const height = await open(page, "verladeplatz"),
    k = anlauf("verladeplatz", height).abkuerzung!,
    mitte = { x: (k.von.x + k.bis.x) / 2, y: (k.von.y + k.bis.y) / 2 },
    u = { x: (k.bis.x - k.von.x) / Math.hypot(k.bis.x - k.von.x, k.bis.y - k.von.y), y: 0 };
  u.y = (k.bis.y - k.von.y) / Math.hypot(k.bis.x - k.von.x, k.bis.y - k.von.y);
  const amWeg = () =>
    page.evaluate<boolean>(
      `${yard}.wear.reihe.pfosten.some((p) => p.heil && Math.hypot(p.x - ${mitte.x}, p.y - ${mitte.y}) < 1)`,
    );
  expect(await amWeg()).toBe(true);
  await page.evaluate(
    `(() => { const s = ${yard}; s.car.setPosition(${mitte.x - u.x * 30}, ${mitte.y - u.y * 30}).setRotation(${Math.atan2(u.y, u.x)}); s.mishap.mark(s.car.rotation); s.speed = 120; })()`,
  );
  await expect.poll(amWeg).toBe(false);
});

// The game's steps fall on other points of the way in every run: the swath must not depend on them.
test("Derselbe Weg lichtet dieselbe Schneise, wo auch immer die Schritte liegen", async ({ page }) => {
  const height = await open(page, "stauholz");
  const [tee, bend] = anlauf("stauholz", height).punkte;
  const reste = await page.evaluate<number[]>(`(() => {
    const d = ${yard}.wear.dickicht, von = ${JSON.stringify(tee)}, bis = ${JSON.stringify(bend)};
    const lang = Math.hypot(bis.x - von.x, bis.y - von.y);
    const an = (t) => [von.x + ((bis.x - von.x) * t) / lang, von.y + ((bis.y - von.y) * t) / lang];
    return Array.from({ length: 16 }, (_, n) => {
      ${yard}.restart();
      for (let t = 0, bis = (1.6 * (n + 1)) / 16; t < lang; t = bis, bis = Math.min(lang, bis + 1.6))
        d.cross(...an(t), ...an(bis));
      return d.dicht;
    });
  })()`);
  expect(new Set(reste).size, reste.join(" ")).toBe(1);
});
