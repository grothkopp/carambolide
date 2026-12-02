import { imZielhof } from "./hofprobe";
import { expect, test, type Page } from "@playwright/test";

async function openYard(page: Page) {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
}

async function flick(page: Page, dx: number, dy: number) {
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - dx * scale, y - dy * scale);
  await page.mouse.up();
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
}

function position(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate(
    `(() => {const car=window.game.scene.getScenes(true)[0].children.getByName("wagen");return {x:car.x,y:car.y};})()`,
  );
}

function pieces(page: Page): Promise<number[][]> {
  return page.evaluate(
    `(() => {const pile=window.game.scene.getScenes(true)[0].children.getByName("blechhaufen");return pile.list.map(p=>[p.x,p.y,p.rotation]);})()`,
  );
}

test("Blech zerfällt, reagiert auf Streif- und Volltreffer und lässt den Wagen frei rollen", async ({
  page,
}, info) => {
  await openYard(page);
  await page.waitForFunction(
    "window.game.scene.getScenes(true)[0].children.getByName('blechhaufen')",
    undefined,
    { timeout: 2000 },
  );
  const intact = await pieces(page);
  await page.screenshot({ path: info.outputPath("schrott-vorher.png") });
  const start = await position(page);
  await flick(page, 58, 0);
  const through = await position(page);
  expect(through.x - start.x).toBeGreaterThan(110);
  const scattered = await pieces(page);
  expect(
    scattered.filter((p, i) => Math.hypot(p[0] - intact[i][0], p[1] - intact[i][1]) > 5).length,
  ).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: info.outputPath("schrott-nachher.png") });
  await flick(page, -58, 0);
  const grazed = await pieces(page);
  const [door] = grazed;
  expect(door[1]).toBeLessThan(scattered[0][1] - 2);
  expect(Math.abs(door[0] - scattered[0][0])).toBeLessThan(scattered[0][1] - door[1]);
  expect(grazed.slice(1)).toEqual(scattered.slice(1));
  await flick(page, 0, -18.5);
  await flick(page, 58, 0);
  const [pushed] = await pieces(page);
  const forward = pushed[0] - door[0];
  expect(forward).toBeGreaterThan(4);
  expect(forward).toBeLessThan(13);
  expect(Math.abs(pushed[1] - door[1])).toBeLessThan(forward / 2);
  expect(pushed[2]).not.toBe(door[2]);
  await page.screenshot({ path: info.outputPath("schrott-angestossen.png") });
  await openYard(page);
  await flick(page, 0, -25);
  const clearStart = await position(page);
  expect(clearStart.y).toBeLessThan(start.y - 15);
  await flick(page, 58, 0);
  const clear = await position(page);
  expect(clear.x - clearStart.x).toBeCloseTo(through.x - start.x, 3);
  expect(clear.y - clearStart.y).toBeCloseTo(through.y - start.y, 3);
  expect(await pieces(page)).toEqual(intact);
});
