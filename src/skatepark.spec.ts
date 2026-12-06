import { expect, test, type Page } from "@playwright/test";
import { spieleAnfahrt } from "./hofprobe";
import { collectErrors, pose, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

// The three elements on Dust Bowl in order: banked turn, barrel-roll ramp, loop.
const ELEMENTE = [
  { art: "steilkurve", name: "Banked Turn" },
  { art: "rolle", name: "Barrel Roll" },
  { art: "looping", name: "Loop" },
] as const;

type Element = { ein: { x: number; y: number }; u: { x: number; y: number }; aus: { x: number; y: number } };

// Sets the car 36 units before the element, heading in (the ramp sits 75 units into its leg), and returns it.
async function vor(page: Page, i: number) {
  await page.goto("/examples/restwert/?bahn=staubtrichter");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
  return page.evaluate<Element>(`(() => {
    const s = ${yard}, e = s.bahn.skatepark[${i}];
    s.car.setPosition(e.ein.x - e.u.x * 36, e.ein.y - e.u.y * 36).setRotation(Math.atan2(e.u.y, e.u.x));
    s.view.shotStopped();
    return { ein: e.ein, u: e.u, aus: e.kunst.aus };
  })()`);
}
// How far past the entry the car stands, along the element's way in.
const voraus = (e: Element, p: { x: number; y: number }) => (p.x - e.ein.x) * e.u.x + (p.y - e.ein.y) * e.u.y;

for (const [i, { art, name }] of ELEMENTE.entries()) {
  test(`${art}: schnell hinein gibt den Trick, und der Wagen kommt dahinter heraus`, async ({ page }) => {
    const errors = collectErrors(page);
    const e = await vor(page, i);
    const start = await pose(page);
    await (
      await touchShot(page)
    )(start.x + e.u.x * 420, start.y + e.u.y * 420);
    await expect(page.locator("#kombo .tricks")).toContainText(name);
    const ende = await pose(page);
    // Through the banked turn the car leaves along the next leg; ramp and loop put it down past their exit.
    if (art === "steilkurve")
      expect(
        (ende.x - e.ein.x) * (e.aus.x - e.ein.x) + (ende.y - e.ein.y) * (e.aus.y - e.ein.y),
      ).toBeGreaterThan(0);
    else expect(voraus(e, ende)).toBeGreaterThan(voraus(e, e.aus) - 1);
    expect(errors).toEqual([]);
  });
  test(`${art}: langsam hinein prallt der Wagen ab wie an einer Bande`, async ({ page }) => {
    const e = await vor(page, i);
    const start = await pose(page);
    await (
      await touchShot(page)
    )(start.x + e.u.x * 40, start.y + e.u.y * 40);
    await expect(page.locator("#kombo .tricks")).not.toContainText(name);
    if (art !== "steilkurve") expect(voraus(e, await pose(page))).toBeLessThan(1);
  });
}

// Too little speed goes wrong in the element's own way (Stefan, 6 December 2026). A flick of `weit` from 36 units
// before the entry meets it at sqrt((weit - 24) / 548) of top speed: its nose reaches the entry 24 units on.
async function schnipp(page: Page, i: number, weit: number) {
  const e = await vor(page, i);
  const start = await pose(page);
  await (
    await touchShot(page)
  )(start.x + e.u.x * weit, start.y + e.u.y * weit);
  await page.waitForFunction(`${yard}.speed === 0`);
  return e;
}

test("looping: halb so schnell fällt der Wagen von oben, ein Bail, und steht vor der Einfahrt", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const e = await schnipp(page, 2, 126);
  await expect(page.locator("#shot-note")).toHaveText("Too slow for the loop · bail");
  await expect(page.locator("#kombo .tricks")).not.toContainText("Loop");
  expect(voraus(e, await pose(page))).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test("looping: zu langsam rollt der Wagen rückwärts heraus und schaut weiter hinein", async ({ page }) => {
  const e = await schnipp(page, 2, 61);
  await expect(page.locator("#shot-note")).toHaveText("Too slow for the loop · rolling back");
  const ende = await pose(page);
  expect(voraus(e, ende)).toBeLessThan(-20);
  expect(
    Math.abs(
      Math.atan2(
        Math.sin(ende.angle - Math.atan2(e.u.y, e.u.x)),
        Math.cos(ende.angle - Math.atan2(e.u.y, e.u.x)),
      ),
    ),
  ).toBeLessThan(0.05);
});

test("rolle: mit zu wenig Schwung überschlägt sich der Wagen hinter der Rampe, ein Bail", async ({
  page,
}) => {
  const e = await schnipp(page, 1, 151);
  await expect(page.locator("#shot-note")).toHaveText("Not enough speed for the roll · bail");
  await expect(page.locator("#kombo .tricks")).not.toContainText("Barrel Roll");
  expect(voraus(e, await pose(page))).toBeGreaterThan(20);
});

test("rolle: noch langsamer ist es ein Hopser über die Kante", async ({ page }) => {
  const e = await schnipp(page, 1, 81);
  await expect(page.locator("#kombo .tricks")).toContainText("Air");
  await expect(page.locator("#kombo .tricks")).not.toContainText("Barrel Roll");
  expect(voraus(e, await pose(page))).toBeGreaterThan(20);
});

// Autopilot: Dust Bowl's authored line takes all three elements on its way to the yard.
test("Die Referenzlinie des Staubtrichters nimmt Steilkurve, Rampe und Looping mit", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=staubtrichter");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.evaluate(`{
    window.gesehen = new Set();
    new MutationObserver(() => window.gesehen.add(document.querySelector("#kombo .tricks").textContent)).observe(
      document.querySelector("#kombo"), { subtree: true, childList: true, characterData: true });
    void 0;
  }`);
  await spieleAnfahrt(page, true);
  const gesehen = await page.evaluate<string>(`[...window.gesehen].join(" | ")`);
  for (const { name } of ELEMENTE) expect(gesehen).toContain(name);
  expect(errors).toEqual([]);
});
