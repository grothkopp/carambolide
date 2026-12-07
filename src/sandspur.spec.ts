import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carPointer, pose } from "./spieltest";

// On a painted desert map a tyre track is pressed sand between two pale ridges, and on asphalt only a faint band
// with a little sand beside it (Stefan, 7 December 2026, of three samples per ground).
const spur = "window.game.scene.getScenes(true)[0].tracks";
// The track canvas has 2 px a unit: one pixel of it as [r, g, b, a].
const pixel = (page: import("@playwright/test").Page, x: number, y: number) =>
  page.evaluate<number[]>(
    `(${spur}.compose(), Array.from(${spur}.texture.context.getImageData(${Math.round(x * 2)}, ${Math.round(y * 2)}, 1, 1).data))`,
  );
const mittel = (werte: number[]) => werte.reduce((a, b) => a + b, 0) / werte.length;

test("Auf der gemalten Wüste liegt die Reifenspur als dunkle Bahn zwischen hellen Wülsten im Sand, auf Asphalt bleibt ein Hauch", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  await expect
    .poll(() =>
      page.evaluate("window.game.scene.getScenes(true)[0].children.list.some((o) => o.name === 'nachtvorn')"),
    )
    .toBe(true);
  const scale = (await page.locator("canvas").boundingBox())!.width / 320;
  const point = await carPointer(page, false);
  await imZielhof(page);
  const start = await pose(page);
  await point("start");
  await point("move", -96 * scale, 0);
  await point("end");
  await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(300);
  // The car ran east: its wheels 5 units either side of its line. The practice yard's asphalt lies under the
  // first stretch, open sand under the rest.
  const asphalt = [112, 116, 120, 124, 128, 132],
    sand = [190, 200, 210, 220, 230, 240, 250, 260],
    rad = start.y - 5;
  for (const x of sand) {
    const bahn = await pixel(page, x, rad);
    expect(bahn[3], `Bahn bei ${x}`).toBeGreaterThan(60);
    expect(bahn[0], `Bahn bei ${x}`).toBeLessThan(120);
  }
  // A ridge lies 1.1 to at least 1.7 units from the wheel's middle, on both sides.
  const wulst = async (xs: number[]) =>
    (await Promise.all(xs.flatMap((x) => [-1.5, 1.5].map((seite) => pixel(page, x, rad + seite))))).filter(
      (p) => p[3] > 0,
    );
  const imSand = await wulst(sand),
    aufAsphalt = await wulst(asphalt);
  expect(imSand.length).toBe(sand.length * 2);
  for (const p of imSand) expect(p[0]).toBeGreaterThan(150);
  expect(mittel(imSand.map((p) => p[3]))).toBeGreaterThan(50);
  for (const x of asphalt) expect((await pixel(page, x, rad))[3], `Bahn bei ${x}`).toBeGreaterThan(30);
  expect(mittel([0, ...aufAsphalt.map((p) => p[3])])).toBeLessThan(mittel(imSand.map((p) => p[3])) / 3);
});
