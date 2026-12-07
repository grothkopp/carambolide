import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

// The painted desert is not a still picture (Stefan, 7 December 2026: a gust that shifts sand somewhere off the
// road): every few seconds streamers of sand run east over open sand in view, from the spots the map's notes name.
test.use({ viewport: { width: 667, height: 375 } });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";
const notiz = JSON.parse(
  readFileSync(new URL("./assets/studie/hof-nacht-quer.json", import.meta.url), "utf8"),
) as { sand: number[][] };
// How long a strip of the notes is: `LAUF` in `werkstatt/nachtrender/leben.py`.
const LAUF = 110;
// The asphalt of a paved course is 46 units wide (`strassenStil`); the corridor between the banks is wider, and
// its sand shoulders may blow.
const ASPHALT = 46;
const offen = async (page: Page) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
};
const fahnen = (page: Page) =>
  page.evaluate<{ x: number; y: number; breit: number }[]>(
    `${yard}.children.list.filter((o) => o.name === "sandwind" && o.visible && o.alpha > 0.3)
      .map((o) => ({ x: o.x, y: o.y, breit: o.displayWidth }))`,
  );

test("Böen wehen Sandfahnen nach Osten über den Sand, keine über die Fahrbahn", async ({ page }) => {
  test.setTimeout(60_000);
  await offen(page);
  await expect.poll(async () => (await fahnen(page)).length, { timeout: 30_000 }).toBeGreaterThan(0);
  const [erste] = await fahnen(page);
  // It lies within the strip of open sand it started in, whole, and runs east.
  const streifen = notiz.sand.filter(
    ([x, y]) => y === erste.y && x <= erste.x && erste.x + erste.breit <= x + LAUF,
  );
  expect(streifen.length).toBeGreaterThan(0);
  await expect
    .poll(async () => (await fahnen(page)).find((f) => f.y === erste.y && f.x > erste.x + 2), {
      timeout: 3000,
    })
    .toBeTruthy();
  // No strip of the notes reaches the asphalt. The course's last two points lie in the yard, where the road leaves
  // the line.
  const punkte = await page.evaluate<{ x: number; y: number }[]>(`${yard}.bahn.punkte.slice(0, -2)`);
  const abstand = (x: number, y: number) =>
    Math.min(
      ...punkte.slice(1).map((b, i) => {
        const a = punkte[i],
          dx = b.x - a.x,
          dy = b.y - a.y,
          t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
      }),
    );
  const aufDerBahn = notiz.sand.filter(([x, y]) =>
    [0, 0.25, 0.5, 0.75, 1].some((k) => abstand(x + k * LAUF, y) < ASPHALT / 2),
  );
  expect(aufDerBahn).toEqual([]);
});

test.describe("bei reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce" });
  test("weht kein Sand", async ({ page }) => {
    await offen(page);
    await expect
      .poll(() => page.evaluate(`${yard}.children.list.some((o) => o.name === "nachtvorn")`))
      .toBe(true);
    // No streamer is even made: a gust would start one within seconds.
    expect(await page.evaluate(`${yard}.children.list.filter((o) => o.name === "sandwind").length`)).toBe(0);
  });
});
