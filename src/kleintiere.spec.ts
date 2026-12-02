import { expect, test, type Page } from "./deutscher-spieltest";
import { collectErrors } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
const tiere = `${yard}.wear.tiere.tiere`;
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

async function open(page: Page, id: string) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
}
const lage = (page: Page) =>
  page.evaluate<string[]>(`${tiere}.map((t) => t.art.bild + ":" + Math.round(t.x) + "," + Math.round(t.y))`);

for (const [id, art] of [
  ["hof", "geier"],
  ["stauholz", "blaufalter"],
  ["raeumhof", "moewe"],
  ["lieferfenster", "fleder"],
])
  test(`${id}: Tiere bewegen sich, ohne dass jemand schnippt`, async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, id);
    const vorher = await lage(page);
    expect(vorher.some((t) => t.startsWith(art + ":"))).toBe(true);
    await page.waitForTimeout(1200);
    const nachher = await lage(page);
    expect(nachher.filter((t, i) => t !== vorher[i]).length).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(`${yard}.speed`)).toBe(0);
    expect(errors).toEqual([]);
  });

test("Die Eidechse huscht weg und verschwindet, wenn der Wagen kommt", async ({ page }) => {
  await open(page, "hof");
  const echse = `${tiere}.find((t) => t.art.bild === "echse")`;
  expect(await page.evaluate(`${echse}.bild.alpha`)).toBe(1);
  const von = await page.evaluate<number>(`((t) => (${yard}.car.setPosition(t.x - 18, t.y), t.x))(${echse})`);
  await expect.poll(() => page.evaluate<number>(`${echse}.bild.alpha`)).toBeLessThan(0.2);
  expect(await page.evaluate<number>(`${echse}.x`)).toBeGreaterThan(von + 30);
});

test("Mit reduzierter Bewegung bleiben die Tiere an ihrem Platz", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "raeumhof");
  const vorher = await lage(page);
  await page.waitForTimeout(700);
  expect(await lage(page)).toEqual(vorher);
});
