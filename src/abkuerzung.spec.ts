import { expect, test, type Page } from "@playwright/test";
import courses from "./bahnen.json" with { type: "json" };
import { collectErrors, pose, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

async function open(page: Page) {
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
}
// The plank pieces still in the banks and still drawn: 1 where the shortcut leaves the road, 2 where it rejoins.
const fence = (page: Page) =>
  page.evaluate<{ standing: number[]; pieces: number[] }>(
    `(s => ({ standing: s.wear.zaun.stehen, pieces: [...new Set(s.objects.filter((o) => o.bruch).map((o) => o.bruch))].sort() }))(${yard})`,
  );

test("Ein sanfter Schnipper prallt am Bretterzaun der Abkürzung ab", async ({ page }) => {
  await open(page);
  await (
    await touchShot(page)
  )(-95, 290);
  expect(await fence(page)).toEqual({ standing: [1, 2], pieces: [1, 2] });
  await expect(page.locator("#kombo .tricks")).not.toContainText("Shortcut");
  expect((await pose(page)).y).toBeGreaterThan(289);
});

test("Ein harter Schnipper bricht durch und spart einen Schnipper bis zum Hof", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const flick = await touchShot(page);
  await flick(0, 20);
  expect(await fence(page)).toEqual({ standing: [], pieces: [] });
  await expect(page.locator("#kombo .tricks")).toContainText("Shortcut");
  const [x, dy] = courses.verladeplatz.start;
  const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
  await flick(x, baseline + dy);
  const end = await pose(page);
  expect(Math.hypot(end.x - x, end.y - baseline - dy)).toBeLessThan(5);
  // The authored line around the loop needs three flicks to the same place.
  await expect(page.locator("#strokes")).toHaveText("2");
  await page.evaluate(`${yard}.restart(); void 0`);
  expect(await fence(page)).toEqual({ standing: [1, 2], pieces: [1, 2] });
  expect(errors).toEqual([]);
});

test("Wer nur das untere Brett bricht, findet das obere noch stehen und fährt es mit jedem Tempo um", async ({
  page,
}) => {
  await open(page);
  const flick = await touchShot(page);
  await flick(-60, 180);
  expect(await fence(page)).toEqual({ standing: [2], pieces: [2] });
  const stand = await pose(page);
  expect(stand.y).toBeLessThan(289);
  // A soft putt up the land reaches the upper piece and still breaks it.
  await flick(stand.x + 10, 150);
  expect(await fence(page)).toEqual({ standing: [], pieces: [] });
  expect((await pose(page)).y).toBeLessThan(179);
});

// A straight passage in each of city, jungle and ice, through a building, a thicket or a hall over the ice
// channel between two lanes: driven nearly straight it lets the car out on the other lane in the same direction;
// hit at a slant it is a bank.
const passagen = [
  // Backlot's passage lies between the third straight and the straight before the gate, not at the tee.
  {
    id: "hinterhof",
    start: [66, 571],
    gerade: [66, 300],
    schraeg: [140, 420],
    drueben: (y: number) => y < 382,
  },
  { id: "palmenlager", gerade: [-268, 240], schraeg: [-320, 280], drueben: (y: number) => y < 291 },
  { id: "raeumhof", gerade: [-138, 100], schraeg: [-180, 40], drueben: (y: number) => y > 28 },
] as const;

async function passage(page: Page, id: string, [x, y]: readonly [number, number], start?: readonly number[]) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
  if (start)
    await page.evaluate(
      `{ const s = ${yard}; s.car.setPosition(${start[0]}, ${start[1]}); s.view.shotStopped(); void 0 }`,
    );
  await (
    await touchShot(page)
  )(x, y);
  return page.evaluate<{ x: number; y: number; sink: number }>(
    `(s => ({ x: s.car.x, y: s.car.y, sink: s.car.sink }))(${yard})`,
  );
}

for (const d of passagen) {
  test(`${d.id}: Gerade durch die Passage kommt der Wagen auf der anderen Spur heraus`, async ({ page }) => {
    const errors = collectErrors(page);
    const end = await passage(page, d.id, d.gerade, "start" in d ? d.start : undefined);
    expect(end.sink).toBe(0);
    expect(d.drueben(end.y)).toBe(true);
    await expect(page.locator("#kombo .tricks")).toContainText("Shortcut");
    expect(errors).toEqual([]);
  });
  test(`${d.id}: Schräg gegen die Passage prallt der Wagen ab`, async ({ page }) => {
    const end = await passage(page, d.id, d.schraeg, "start" in d ? d.start : undefined);
    expect(d.drueben(end.y)).toBe(false);
    await expect(page.locator("#kombo .tricks")).not.toContainText("Shortcut");
  });
}

test("Räumhof: Durch die Halle über dem Eiskanal sind es zwei Schnipper bis zum Hof statt drei", async ({
  page,
}) => {
  await passage(page, "raeumhof", [-138, 100]);
  const [sx, dy] = courses.raeumhof.start;
  const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
  await (
    await touchShot(page)
  )(sx, baseline + dy);
  const end = await pose(page);
  expect(Math.hypot(end.x - sx, end.y - baseline - dy)).toBeLessThan(5);
  await expect(page.locator("#strokes")).toHaveText("2");
});

test("Hinterhof: Mit der Passage sind es drei Schnipper bis zum Hof statt vier", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hinterhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
  const [tee, ecke] = await page.evaluate<{ x: number; y: number }[]>(`${yard}.bahn.punkte.slice(0, 2)`);
  const weit = Math.hypot(ecke.x - tee.x, ecke.y - tee.y);
  const flick = await touchShot(page);
  // A full drive around the first corners ends on the third straight in front of the passage.
  await flick(tee.x + ((ecke.x - tee.x) / weit) * 560, tee.y + ((ecke.y - tee.y) / weit) * 560);
  await flick((await pose(page)).x, 300);
  await expect(page.locator("#kombo .tricks")).toContainText("Shortcut");
  const [sx, dy] = courses.hinterhof.start;
  const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
  await flick(sx, baseline + dy);
  const end = await pose(page);
  expect(Math.hypot(end.x - sx, end.y - baseline - dy)).toBeLessThan(5);
  await expect(page.locator("#strokes")).toHaveText("3");
});
