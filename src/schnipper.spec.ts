import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose, sampleRoad } from "./spieltest";

for (const touch of [false, true]) {
  test(`Schnipper mit ${touch ? "Finger" : "Maus"}: zielen, ausrollen und erneut starten`, async ({
    browser,
  }, info) => {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
    });
    const errors = collectErrors(page);
    await page.goto("/examples/restwert/?bahn=hof");
    await page.waitForFunction(
      "window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')",
      undefined,
      { timeout: 4000 },
    );
    const box = (await page.locator("canvas").boundingBox())!;
    const scale = box.width / 320;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const point = await pointerFor(page, touch, x, y);
    const start = await pose(page);
    await point("start");
    await point("end");
    expect(await pose(page)).toEqual(start);
    await expect(page.locator("#strokes")).toHaveText("0");
    if (touch) {
      await point("start");
      await point("move", x - 15 * scale, y);
      await point("cancel");
      expect(await pose(page)).toEqual(start);
      await expect(page.locator("#strokes")).toHaveText("0");
    }
    await point("start");
    await point("move", x - 22 * scale, y + 22 * scale);
    const aim = await pose(page);
    expect(aim.aiming).toBe(true);
    expect(aim.angle).toBeCloseTo(-Math.PI / 4, 1);
    expect(aim.x).toBe(start.x);
    await page.screenshot({ path: info.outputPath("zielen.png") });
    await point("end");
    await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(start.x + 8);
    await page.waitForTimeout(1400);
    const stop = await pose(page);
    expect(stop.aiming).toBe(false);
    expect(Math.abs(stop.x - start.x + (stop.y - start.y))).toBeLessThan(2);
    await page.waitForTimeout(150);
    expect(await pose(page)).toEqual(stop);
    await point("start");
    await point("move", x + 22 * scale, y);
    await point("end");
    await expect.poll(async () => (await pose(page)).x).toBeLessThan(stop.x - 3);
    expect(errors).toEqual([]);
    await page.close();
  });
}

test("Voller Auszug hinterlässt zwei Reifenspuren, die über vier Schnipper verblassen", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  await imZielhof(page);
  const start = await pose(page);
  const sand = await sampleRoad(page, start.y);
  const asphalt = await sampleRoad(page, start.y, 131);
  await point("start");
  await point("move", x - 96 * scale, y);
  await point("end");
  await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(300);
  const marks = await sampleRoad(page, start.y);
  const roadMarks = await sampleRoad(page, start.y, 131);
  // Compare the same rear tyre just before and after the edge of the road.
  expect(roadMarks[3]).toBeLessThan(asphalt[3] - 5);
  expect(marks[3] - roadMarks[3]).toBeGreaterThan((sand[3] - asphalt[3]) * 0.3);
  expect(Math.min(...marks.slice(1, 6))).toBeLessThan(Math.min(...sand.slice(1, 6)) - 12);
  expect(Math.min(...marks.slice(11, 16))).toBeLessThan(Math.min(...sand.slice(11, 16)) - 12);
  expect(marks[8]).toBe(sand[8]);
  await page.screenshot({ path: info.outputPath("fahrspuren.png") });
  await point("start");
  await point("move", x, y + 20 * scale);
  await point("end");
  await expect.poll(async () => (await pose(page)).y).toBeLessThan(start.y - 8);
  const contrast = (pixels: number[]) => pixels.reduce((sum, v, i) => sum + Math.abs(v - sand[i]), 0);
  let previous = contrast(marks);
  for (let shot = 2; shot <= 5; shot++) {
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
    const road = await sampleRoad(page, start.y);
    expect(contrast(road)).toBeLessThan(previous);
    if (shot < 5) {
      expect(contrast(road)).toBeGreaterThan(0);
      await point("start");
      await point("end");
      expect(await sampleRoad(page, start.y)).toEqual(road);
      await point("start");
      await point("move", x, y + 12 * scale);
      await point("end");
    } else {
      expect(road).toEqual(sand);
    }
    previous = contrast(road);
  }
});

test("Bande, befestigter Südrand und erneuter Versuch zählen je einen gültigen Schnipper", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320,
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  const score = page.locator("#strokes");
  const launch = async (dx: number, dy: number) => {
    await point("start");
    await point("move", x - dx * scale, y - dy * scale);
    await point("end");
  };
  await imZielhof(page);
  const initial = await pose(page);
  await launch(32, -42.66667);
  await expect(score).toHaveText("1");
  await expect.poll(async () => (await pose(page)).angle).toBeCloseTo(Math.atan2(32, 24), 1);
  // The middle section of the curved bank is horizontal. After hitting the rail, energy loss shortens the return leg.
  await expect.poll(async () => (await pose(page)).y).toBeGreaterThan(35);
  await page.waitForTimeout(1400);
  const bank = await pose(page);
  expect(bank.x).toBeGreaterThan(initial.x + 45);
  expect(bank.y).toBeLessThan(initial.y - 5);
  await page.screenshot({ path: info.outputPath("bandenschuss.png") });
  await launch(-36, 84);
  await expect(score).toHaveText("2");
  await expect.poll(async () => (await pose(page)).y).toBeGreaterThan(bank.y + 15);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  const rim = await pose(page);
  expect(rim.y).toBeGreaterThan(165);
  expect(rim.y).toBeLessThan(180);
  await expect(page.locator("#shot-note")).not.toContainText("Aus");
  await launch(0, 0);
  await expect(score).toHaveText("2");
  await launch(-16, 0);
  await expect(score).toHaveText("3");
  await expect.poll(async () => (await pose(page)).x).toBeLessThan(rim.x - 5);
});
