import { expect, test, type Page } from "@playwright/test";
import { collectErrors, pose, touchShot } from "./spieltest";

// Wanted (quest 41): a police car waits in a side street across the straight. A fast car is past before it crosses;
// a slow one is rammed into the side street opposite, a bail, and plays on from there. Once set off, it stays put.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
type Kreuzung = {
  p: { x: number; y: number };
  u: { x: number; y: number };
  q: { x: number; y: number };
  halb: number;
};

async function open(page: Page, vor: number) {
  await page.goto("/examples/restwert/?bahn=wagenschuppen");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
  return page.evaluate<Kreuzung>(`(() => {
    const s = ${yard}, k = s.bahn.polizei;
    s.car.setPosition(k.p.x - k.u.x * ${vor}, k.p.y - k.u.y * ${vor}).setRotation(Math.atan2(k.u.y, k.u.x));
    s.view.shotStopped();
    return k;
  })()`);
}
const lage = (k: Kreuzung, p: { x: number; y: number }) => ({
  laengs: (p.x - k.p.x) * k.u.x + (p.y - k.p.y) * k.u.y,
  quer: (p.x - k.p.x) * k.q.x + (p.y - k.p.y) * k.q.y,
});
const polizei = (page: Page) =>
  page.evaluate<{ x: number; y: number; zustand: string }>(
    `(() => { const p = ${yard}.police; return { x: p.wagen.x, y: p.wagen.y, zustand: p.zustand }; })()`,
  );

test("Schnell vorbei ist man durch, bevor die Polizei über die Straße schießt", async ({ page }) => {
  const errors = collectErrors(page);
  const k = await open(page, 110);
  const start = await pose(page);
  await (
    await touchShot(page)
  )(start.x + k.u.x * 420, start.y + k.u.y * 420);
  await expect.poll(async () => (await polizei(page)).zustand).toBe("steht");
  expect(lage(k, await polizei(page)).quer).toBeLessThan(-k.halb);
  expect(lage(k, await pose(page)).laengs).toBeGreaterThan(20);
  await expect(page.locator("#shot-note")).not.toHaveText(/Police/);
  expect(errors).toEqual([]);
});

test("Zu langsam rammt sie den Wagen in die Seitenstraße gegenüber, und es geht von dort weiter", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const k = await open(page, 90);
  const start = await pose(page);
  await (
    await touchShot(page)
  )(start.x + k.u.x * 110, start.y + k.u.y * 110);
  await expect(page.locator("#shot-note")).toHaveText("Police! Too slow past the crossing · bail");
  await expect.poll(async () => (await polizei(page)).zustand).toBe("steht");
  const ende = lage(k, await pose(page));
  expect(ende.quer).toBeLessThan(-k.halb);
  await expect(page.locator("#strokes")).toHaveText("1");
  // Once set off it stays on the far side: driving past again leaves it where it is.
  const steht = await polizei(page);
  await page.evaluate(`(() => {
    const s = ${yard}, k = s.bahn.polizei;
    s.car.setPosition(k.p.x - k.u.x * 90, k.p.y - k.u.y * 90).setRotation(Math.atan2(k.u.y, k.u.x));
    s.view.shotStopped();
  })()`);
  const wieder = await pose(page);
  await (
    await touchShot(page)
  )(wieder.x + k.u.x * 110, wieder.y + k.u.y * 110);
  expect(await polizei(page)).toEqual(steht);
  expect(lage(k, await pose(page)).laengs).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
