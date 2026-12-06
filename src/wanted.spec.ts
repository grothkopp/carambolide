import { expect, test, type Page } from "@playwright/test";
import { collectErrors, pose, touchShot } from "./spieltest";

// Wanted (quest 41): a police car waits in a side street across the straight. A fast car is past before it crosses
// and leaves it parked across the road; a slow one, or one that stops at the crossing, is rammed and goes back to
// where its flick began, and the police backs into its side street to wait again.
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

test("Zu langsam rammt sie den Wagen, er muss vom Startpunkt neu, und sie fährt zurück in ihre Seitenstraße", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const k = await open(page, 90);
  const start = await pose(page);
  const wartet = await polizei(page);
  await (
    await touchShot(page)
  )(start.x + k.u.x * 110, start.y + k.u.y * 110);
  await expect(page.locator("#shot-note")).toHaveText("Rammed by the police · try again");
  await expect.poll(async () => (await polizei(page)).zustand).toBe("wartet");
  expect(await polizei(page)).toEqual(wartet);
  const zurueck = await pose(page);
  expect(Math.hypot(zurueck.x - start.x, zurueck.y - start.y)).toBeLessThan(2);
  await expect(page.locator("#strokes")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("Wer an der Kreuzung stehen bleibt, wird auch gerammt", async ({ page }) => {
  const k = await open(page, 100);
  const start = await pose(page);
  // This flick stops 33 units before the crossing, short of the trigger for a moving car.
  await (
    await touchShot(page)
  )(start.x + k.u.x * 67, start.y + k.u.y * 67);
  await expect(page.locator("#shot-note")).toHaveText("Rammed by the police · try again");
  await expect.poll(async () => (await polizei(page)).zustand).toBe("wartet");
  const zurueck = await pose(page);
  expect(Math.hypot(zurueck.x - start.x, zurueck.y - start.y)).toBeLessThan(2);
});
