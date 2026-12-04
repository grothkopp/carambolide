import type { Page } from "@playwright/test";
import { expect, test } from "./deutscher-spieltest";
import { imZielhof } from "./hofprobe";
import { collectErrors, pose, touchShot, unlockAll } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

async function open(page: Page, id: string) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await imZielhof(page);
  return page.evaluate<number>(`${yard}.ground.height * 0.6`);
}
// Counts every frame in which the world holds or the car goes under.
const watch = `{
  window.seen = { held: 0, falling: 0, deepest: 0, words: [] };
  const s = ${yard}, pop = s.fx.pop.bind(s.fx);
  s.fx.pop = (x, y, word, ...rest) => { window.seen.words.push(word); pop(x, y, word, ...rest); };
  s.events.on("postupdate", () => {
    window.seen.held += s.beat.held > 0;
    window.seen.falling += s.beat.falling;
    window.seen.deepest = Math.max(window.seen.deepest, s.car.sink);
  });
  void 0;
}`;
type Seen = { held: number; falling: number; deepest: number; words: string[] };
const seen = (page: Page) => page.evaluate<Seen>("window.seen");

test("Ein Rammstoß gegen den Bus hält die Welt an und zeigt Wirkung", async ({ page }) => {
  const errors = collectErrors(page);
  const baseline = await open(page, "prallhof");
  await page.evaluate(watch);
  const flick = await touchShot(page);
  await flick(300, baseline - 8);
  const now = await seen(page);
  expect((await pose(page)).x).toBeLessThan(130);
  expect(now.words).toContain("RUMMS!");
  expect(now.held).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("Solange die Welt anhält, stehen auch die Lieferwagen", async ({ page }) => {
  await open(page, "lieferfenster");
  const moved = (hold: number) =>
    page.evaluate<number>(`new Promise((done) => {
      const s = ${yard}, from = s.city.elapsed;
      s.beat.hold(${hold});
      setTimeout(() => done((s.city.elapsed - from + 2 * s.city.period) % (2 * s.city.period)), 250);
    })`);
  expect(await moved(0)).toBeGreaterThan(150);
  expect(await moved(1000)).toBe(0);
});

test("Im Staubtrichter versinkt der Wagen und steht dann wieder am alten Platz", async ({ page }) => {
  const errors = collectErrors(page);
  const baseline = await open(page, "staubtrichter");
  const start = await pose(page);
  await page.evaluate(watch);
  const flick = await touchShot(page);
  const shot = flick(262, baseline);
  await page.waitForFunction(`${yard}.beat.falling && ${yard}.car.sink > 0.1`);
  await expect(page.locator("#shot-note")).toContainText("Staubtrichter");
  await shot;
  expect((await seen(page)).deepest).toBe(1);
  const end = await pose(page);
  expect([end.x, end.y]).toEqual([start.x, start.y]);
  expect(await page.evaluate(`${yard}.car.sink`)).toBe(0);
  await expect(page.locator("#strokes")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("Ein Neustart mitten im Versinken stellt den ganzen Wagen an den Abschlag", async ({ page }) => {
  const baseline = await open(page, "staubtrichter");
  const start = await pose(page);
  const flick = await touchShot(page);
  const shot = flick(262, baseline);
  await page.waitForFunction(`${yard}.beat.falling && ${yard}.car.sink > 0.1`);
  await page.evaluate(`${yard}.restart(); void 0`);
  await shot;
  await page.waitForTimeout(600);
  const end = await pose(page);
  expect([end.x, end.y]).toEqual([start.x, start.y]);
  expect(await page.evaluate(`${yard}.car.sink`)).toBe(0);
  await expect(page.locator("#strokes")).toHaveText("0");
});

test("Reduzierte Bewegung lässt beides weg, der Schuss endet an derselben Stelle", async ({ page }) => {
  const ends: number[][] = [];
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    let baseline = await open(page, "prallhof");
    await page.evaluate(watch);
    const flick = await touchShot(page);
    await flick(160, baseline - 200);
    const { x, y } = await pose(page);
    ends.push([x, y, Number((await seen(page)).held > 0)]);
    baseline = await open(page, "staubtrichter");
    await page.evaluate(watch);
    await flick(262, baseline);
    expect((await seen(page)).falling > 0).toBe(reducedMotion === "no-preference");
  }
  expect(ends[0][0]).toBeCloseTo(ends[1][0], 1);
  expect(ends[0][1]).toBeCloseTo(ends[1][1], 1);
  expect([ends[0][2], ends[1][2]]).toEqual([1, 0]);
});

test("Der KAPUTT-Hinweis erscheint dreimal und nach dem ersten KAPUTT nie wieder", async ({ page }) => {
  await unlockAll(page);
  const note = page.locator("#shot-note"),
    rule = "6 Dinge in einem Schnipper zerlegt · der geht aufs Haus";
  await open(page, "hof");
  const wreck = async (things: number) => {
    await page.evaluate(`${yard}.restart(); void 0`);
    await page.evaluate(
      `{ const clang = ${yard}.wear.impactSound; for (let i = 0; i < ${things}; i++) clang(); }`,
    );
  };
  await wreck(1);
  await expect(note).toHaveText("");
  for (let i = 0; i < 3; i++) {
    await wreck(2);
    await expect(note).toHaveText(rule);
  }
  await wreck(2);
  await expect(note).toHaveText("");
  await page.evaluate(`localStorage.removeItem("restwert:kaputt-hinweis")`);
  await wreck(6);
  await expect(note).toContainText("KAPUTT!");
  await wreck(2);
  await expect(note).toHaveText("");
  await page.getByRole("button", { name: "Spielmenü" }).click();
  await expect(page.locator(".menu-actions")).toContainText("Zerlege 6 Dinge in einem Schnipper");
});
