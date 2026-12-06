import { expect, type Page } from "@playwright/test";
import { anlauf } from "./anfahrten";
import courses from "./bahnen.json" with { type: "json" };
import { carScreen, pointerFor, pose, pullForRange } from "./spieltest";

// Finale-only specs start at the former tee, including after a real restart or course selection.
export async function imZielhof(page: Page) {
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.evaluate(`(() => {
    const scene = window.game.scene.getScenes(true)[0];
    const place = () => {
      const [x, dy] = scene.selection.course.start;
      scene.car.setPosition(x, scene.ground.height * 0.6 + dy).setRotation(0);
      if (scene.view) {
        scene.view.since = -Infinity;
        queueMicrotask(() => {
          scene.view.since = -Infinity;
        });
      }
    };
    scene.events.on("bahnstart", place);
    place();
  })()`);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

// A stop is a vertex index or the midpoint between two vertices (e.g. 2.5).
// With a run-out, aim down the approaching straight and let the angled faces carry the shot.
// Without one, putt directly to the chosen stop. A third number moves the stop that far to the right of its leg,
// where a banked turn leaves the car high on its outer side. These are authored lines for real pointer play.
type Linie = [number, number?, number?][];
const route: Record<keyof typeof courses, Linie> = {
  hof: [
    [1.5, 276.6],
    [4, 482.3],
  ],
  prallhof: [[3, 497.8], [6]],
  verladeplatz: [[1.5, 328.8], [3.5, 324.7], [7]],
  staubtrichter: [[1.5, 265, 20], [3.5, 458, 6], [5.5, 354, -23], [7]],
  kippwerk: [[2]],
  palmenlager: [[3, 525.8], [4.5], [8]],
  seilfaehre: [[3.5, 528.4], [5.5, 327.0], [7]],
  // Up the straight cut through the meander's tips; the wide road takes five flicks (`breiterWeg`).
  wurzelbogen: [[2], [4], [7]],
  stauholz: [[2.5, 331.0], [5, 335.6], [7]],
  kronenwinde: [[3.5, 462.5], [5], [8, 209.4]],
  raeumhof: [[2.5, 480.8], [5], [6]],
  schlepperkaje: [[1.5], [4, 445.3], [6]],
  schollenpost: [[2.5, 403.6], [5.5, 389.9], [7]],
  pressruecken: [[2]],
  eisbrecher: [[2.5, 484], [5, 440], [7]],
  hinterhof: [[2.5, 423.5], [4, 243.5], [6.5, 308.8], [8]],
  lieferfenster: [[2.5, 484], [5, 440], [7]],
  wagenschuppen: [[0.5]],
  // Through the maze: every corner's straight-on alley is a dead end, so the line stops at each turn.
  flachwagen: [[1], [2], [3.5], [6, 180]],
  hochbahn: [[2.5, 462.5], [3], [5]],
};

// Root Arch's wide road through every dip, for the test that it still leads to the yard.
export const breiterWeg: Linie = [[1], [2], [4, 396], [5.5], [7]];

function station(points: { x: number; y: number }[], index: number, quer = 0) {
  const a = points[Math.floor(index)],
    b = points[Math.ceil(index)],
    mitte = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (!quer) return mitte;
  const c = points[Math.floor(index) + 1],
    l = Math.hypot(c.x - a.x, c.y - a.y);
  return { x: mitte.x - ((c.y - a.y) / l) * quer, y: mitte.y + ((c.x - a.x) / l) * quer };
}

function screenPull(distance: number, width: number, height: number) {
  const desired = pullForRange(distance);
  const full = Math.min(90, (height * 0.46 * 320) / width);
  const knee = Math.min(60, full * 0.8);
  const extra = desired - knee;
  const coefficient = (90 - full) / (full - knee) ** 2;
  const pull = extra > 0 ? knee + (2 * extra) / (1 + Math.sqrt(1 + 4 * coefficient * extra)) : desired;
  return (width * pull) / 320;
}

export async function spieleAnfahrt(page: Page, touch: boolean, linie?: Linie) {
  const id = new URL(page.url()).searchParams.get("bahn") as keyof typeof courses;
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const height = await page.evaluate<number>("window.game.scene.getScenes(true)[0].ground.height");
  const [x, dy] = courses[id].start;
  const points = [...anlauf(id, height).punkte, { x, y: height * 0.6 + dy }];
  const tee = await pose(page);
  expect(tee.x).toBeCloseTo(points[0].x);
  expect(tee.y).toBeCloseTo(points[0].y);
  const initial = Number(await page.locator("#strokes").textContent());
  const { width, height: screenHeight } = page.viewportSize()!;
  let prev = 0,
    frei = 0;
  for (const [stop, runout, quer] of linie ?? route[id]) {
    const target = station(points, stop, quer);
    const from = await pose(page);
    const origin = await carScreen(page);
    const pointer = await pointerFor(page, touch, origin.x, origin.y);
    const aim = runout ? points[Math.floor(prev) + 1] : target;
    const dx = aim.x - from.x,
      dy = aim.y - from.y;
    const distance = Math.hypot(dx, dy);
    const scale = screenPull(runout ?? distance, width, screenHeight) / distance;
    await pointer("start");
    await pointer("move", origin.x - dx * scale, origin.y - dy * scale);
    await pointer("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
    const landed = await pose(page);
    expect(
      Math.hypot(landed.x - target.x, landed.y - target.y),
      `${id} → ${stop} (${landed.x}, ${landed.y})`,
    ).toBeLessThan(5);
    // A flick that spells KAPUTT is on the house.
    frei += await page.locator("#shot-note", { hasText: "KAPUTT!" }).count();
    prev = stop;
  }
  const played = Number(await page.locator("#strokes").textContent()) - initial;
  expect(played).toBe((linie ?? route[id]).length - frei);
  return played;
}

// Reach the closed west and east rims on the clear lane just north of the west gate.
export async function zurQuerlinie(page: Page, touch: boolean) {
  const approach = await spieleAnfahrt(page, touch);
  const { width } = page.viewportSize()!;
  const origin = await carScreen(page);
  const pointer = await pointerFor(page, touch, origin.x, origin.y);
  await pointer("start");
  await pointer("move", origin.x, origin.y + (width / 320) * (3 + 87 * Math.sqrt(42 / 360)));
  await pointer("end");
  await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  return approach + 1;
}
