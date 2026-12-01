import { expect, test, type Page } from "@playwright/test";

import { shoot } from "../../tests/game";

type Pose = { x: number; y: number; angle: number; aiming: boolean };

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

async function pose(page: Page): Promise<Pose> {
  return page.evaluate(`(() => {
    const scene = window.game.scene.getScenes(true)[0];
    const car = scene.children.getByName("wagen");
    return { x: car.x, y: car.y, angle: car.rotation, aiming: scene.children.getByName("zugpfeil").visible };
  })()`);
}

async function pointerFor(page: Page, touch: boolean, x: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  return async function point(type: "start" | "move" | "end" | "cancel", px = x, py = y) {
    if (touch) {
      const types = {
        start: "touchStart",
        move: "touchMove",
        end: "touchEnd",
        cancel: "touchCancel",
      } as const;
      await cdp.send("Input.dispatchTouchEvent", {
        type: types[type],
        touchPoints: type === "end" || type === "cancel" ? [] : [{ x: px, y: py }],
      });
    } else if (type === "end") await page.mouse.up();
    else {
      await page.mouse.move(px, py);
      if (type === "start") await page.mouse.down();
    }
  };
}

for (const touch of [false, true]) {
  test(`Schnipper mit ${touch ? "Finger" : "Maus"}: zielen, ausrollen und erneut starten`, async ({
    browser,
  }, info) => {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 960, height: 600 },
      hasTouch: touch,
    });
    const errors = collectErrors(page);
    await page.goto("/examples/restwert/");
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

async function sampleRoad(page: Page, y: number) {
  await shoot(page);
  return page.evaluate(
    ({ x, y }) => {
      const shot = window.shot,
        scale = shot.width / 320;
      return Array.from({ length: 17 }, (_, i) => {
        const col = Math.floor((x + 0.5) * scale),
          row = Math.floor((y + i - 8 + 0.5) * scale);
        return shot.data[(row * shot.width + col) * 4];
      });
    },
    { x: 160, y },
  );
}

test("Voller Auszug hinterlässt zwei Reifenspuren, die über vier Schnipper verblassen", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  const start = await pose(page);
  const sand = await sampleRoad(page, start.y);
  await point("start");
  await point("move", x - 56 * scale, y);
  await point("end");
  await expect.poll(async () => (await pose(page)).x).toBeGreaterThan(300);
  const marks = await sampleRoad(page, start.y);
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

test("Bande, Aus und erneuter Versuch zählen je einen gültigen Schnipper", async ({ page }, info) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/");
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
  const initial = await pose(page);
  await launch(24, -32);
  await expect(score).toHaveText("1");
  await expect.poll(async () => (await pose(page)).angle).toBeCloseTo(Math.atan2(32, 24), 1);
  // Free roll is 205.5 units. After hitting the rail, energy loss shortens the return leg.
  await expect.poll(async () => (await pose(page)).y).toBeGreaterThan(35);
  await page.waitForTimeout(1400);
  const bank = await pose(page);
  expect(bank.x).toBeGreaterThan(initial.x + 70);
  expect(bank.y).toBeLessThan(80);
  await page.screenshot({ path: info.outputPath("bandenschuss.png") });
  await launch(0, 51);
  await expect(score).toHaveText("2");
  await expect.poll(async () => (await pose(page)).y).toBeGreaterThan(bank.y + 15);
  await expect(page.locator("#shot-note")).toContainText("Aus");
  expect(await pose(page)).toEqual(bank);
  await launch(0, 0);
  await expect(score).toHaveText("2");
  await launch(-16, 0);
  await expect(score).toHaveText("3");
  await expect.poll(async () => (await pose(page)).x).toBeLessThan(bank.x - 5);
});

for (const touch of [false, true]) {
  test.describe(`Abschlepper mit ${touch ? "Finger" : "Maus"}`, () => {
    test.use({
      viewport: touch ? { width: 375, height: 667 } : { width: 960, height: 600 },
      hasTouch: touch,
    });
    test("überrollen, landen, erneut spielen", async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
      const start = await pose(page);
      const heap = () =>
        page.evaluate(
          "window.game.scene.getScenes(true)[0].children.getByName('blechhaufen').list.map(p=>[p.x,p.y,p.angle])",
        );
      const intact = await heap();
      const cleanSand = await sampleRoad(page, start.y);
      const box = (await page.locator("canvas").boundingBox())!;
      const scale = box.width / 320,
        x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const point = await pointerFor(page, touch, x, y);
      const launch = async (dx: number, dy: number) => {
        await point("start");
        await point("move", x - dx * scale, y - dy * scale);
        await point("end");
        await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
      };
      const replay = page.getByRole("button", { name: "Noch eine Runde" });
      await launch(36, 0);
      expect(await heap()).not.toEqual(intact);
      await launch(0, -30);
      expect((await pose(page)).y).toBeLessThan(start.y - 56);
      await expect(replay).toBeHidden();
      await launch(0, 26);
      await expect(page.getByRole("status")).toContainText("3 Schnipper");
      await expect(replay).toBeVisible();
      await page.screenshot({ path: info.outputPath("aufgeladen.png") });
      const parked = await pose(page);
      await launch(-24, 0);
      expect(await pose(page)).toEqual(parked);
      await expect(page.locator("#strokes")).toHaveText("3");
      if (touch) await replay.tap();
      else await replay.click();
      await expect(page.locator("#strokes")).toHaveText("0");
      expect(await pose(page)).toEqual(start);
      expect(await heap()).toEqual(intact);
      expect(await sampleRoad(page, start.y)).toEqual(cleanSand);
      await expect(replay).toBeHidden();
      await launch(36, 0);
      expect(await heap()).not.toEqual(intact);
      await expect(page.locator("#strokes")).toHaveText("1");
      expect(errors).toEqual([]);
    });
  });
}
