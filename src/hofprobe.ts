import { expect, type Page } from "@playwright/test";
import { anlauf } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import { pointerFor, pose } from "./spieltest";

// Finale-only specs start at the former tee, including after a real restart or course selection.
export async function imZielhof(page: Page) {
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.evaluate(`(() => {
    const scene = window.game.scene.getScenes(true)[0];
    const place = () => {
      const [x, dy] = scene.selection.course.start;
      scene.car.setPosition(x, scene.ground.height * 0.6 + dy).setRotation(0);
    };
    scene.events.on("bahnstart", place);
    place();
  })()`);
}

// Waypoints which leave an unobstructed line for a car-width putt through each bend.
const route = {
  hof: [1, 3, 7],
  prallhof: [1, 2, 3, 5, 6],
  verladeplatz: [1, 2, 3, 4, 5, 6, 8],
  staubtrichter: [1, 2, 3, 4, 5, 7],
  kippwerk: [1, 2, 3, 4, 5, 7],
  palmenlager: [1, 2, 3, 5, 7, 8],
  seilfaehre: [1, 2, 3, 4, 5, 7],
  wurzelbogen: [1, 2, 3, 4, 5, 6, 8],
  stauholz: [1, 2, 3, 4, 5, 7],
  kronenwinde: [1, 2, 3, 4, 6, 8],
  raeumhof: [1, 2, 3, 4, 6],
  schlepperkaje: [2, 3, 4, 6],
  schollenpost: [1, 2, 3, 4, 5, 7],
  pressruecken: [1, 2, 3, 4, 7],
  eisbrecher: [1, 2, 3, 4, 5, 7],
  hinterhof: [1, 2, 3, 4, 5, 6, 8],
} satisfies Record<keyof typeof courses, number[]>;

export async function spieleAnfahrt(page: Page, touch: boolean) {
  const id = new URL(page.url()).searchParams.get("bahn") as keyof typeof courses;
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const height = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height");
  const points = anlauf(id, height).punkte;
  const [x, dy] = courses[id].start;
  const all = [...points, { x, y: height * 0.6 + dy }];
  const targets = route[id].map((index) => all[index]);
  const tee = await pose(page);
  expect(tee.x).toBeCloseTo(points[0].x);
  expect(tee.y).toBeCloseTo(points[0].y);
  const initial = Number(await page.locator("#strokes").textContent());
  const { width, height: screenHeight } = page.viewportSize()!;
  const cx = width / 2,
    cy = screenHeight / 2;
  const pointer = await pointerFor(page, touch, cx, cy);
  for (const target of targets) {
    const from = await pose(page);
    const dx = target.x - from.x,
      dy = target.y - from.y;
    const distance = Math.hypot(dx, dy);
    // Invert the compressed pull on short landscape screens as well as the normal linear scale.
    const desired = 3 + 87 * Math.sqrt(distance / 360);
    const full = Math.min(90, (screenHeight * 0.46 * 320) / width);
    const knee = Math.min(60, full * 0.8);
    const extra = desired - knee;
    const coefficient = (90 - full) / (full - knee) ** 2;
    const pull = extra > 0 ? knee + (2 * extra) / (1 + Math.sqrt(1 + 4 * coefficient * extra)) : desired;
    const scale = ((width / 320) * pull) / distance;
    await pointer("start");
    await pointer("move", cx - dx * scale, cy - dy * scale);
    await pointer("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
    const landed = await pose(page);
    expect(
      Math.hypot(landed.x - target.x, landed.y - target.y),
      `${id} → ${target.x}, ${target.y}`,
    ).toBeLessThan(5);
  }
  const played = Number(await page.locator("#strokes").textContent()) - initial;
  expect(played).toBe(targets.length);
  return played;
}

// Reach the closed west and east rims on the clear lane just north of the west gate.
export async function zurQuerlinie(page: Page, touch: boolean) {
  const approach = await spieleAnfahrt(page, touch);
  const { width, height } = page.viewportSize()!;
  const pointer = await pointerFor(page, touch, width / 2, height / 2);
  await pointer("start");
  await pointer("move", width / 2, height / 2 + (width / 320) * (3 + 87 * Math.sqrt(42 / 360)));
  await pointer("end");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  return approach + 1;
}
