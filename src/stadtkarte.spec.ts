import { expect, test } from "@playwright/test";
import { tierabstand } from "./spieltest";

// The city's maps are painted from the night render (Stefan, 7 December 2026: mood N8, a rainy night under sodium
// lamps). What the game still drew itself stood out on them and is a rendered picture while the map shows.
test.use({ viewport: { width: 667, height: 375 } });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";
const offen = async (page: Page, zusatz = "") => {
  await page.goto("/examples/restwert/?bahn=hinterhof" + zusatz);
  await page.waitForFunction(bereit);
};

// On the painted night map the game's flat drawings of pigeons, bats and the newspaper stood out: their frames
// hold rendered pictures while the map shows.
const STADTTIERE = ["taube0", "taube1", "taubenflug0", "taubenflug1", "fleder0", "fleder1", "zeitung0"];

test("Tauben, Fledermäuse und Zeitung der Stadt sind gerenderte Bilder, solange die gemalte Karte liegt", async ({
  page,
}) => {
  await offen(page);
  await expect.poll(() => tierabstand(page, "nachtkleintiere", STADTTIERE)).toBeLessThan(1);
  await offen(page, "&grafik=comic");
  expect(await tierabstand(page, "nachtkleintiere", STADTTIERE)).toBe(-1);
});

// The tow gate and what the car loses were the game's flat drawings on the painted night map: they are rendered
// pictures in the night's light there, as they are by day (`eiskarte.spec.ts`).
const blech = (page: Page) =>
  page.evaluate<{ tor: number; gezeichnet: boolean; teile: string[] }>(`(() => {
    const s = ${yard}, liste = s.children.list;
    for (let i = 0; i < 7; i++) s.wear.dent(0.9);
    return {
      tor: liste.filter((o) => o.name === "torbild" && o.visible).length,
      gezeichnet: liste.filter((o) => o.name === "torfluegel").some((o) => o.visible),
      teile: s.wear.teile.liegen.map((t) => t.texture.key),
    };
  })()`);

test("Schlepptor und abgefallene Teile sind in der Nacht gerenderte Bilder", async ({ page }) => {
  await offen(page);
  await expect
    .poll(() => page.evaluate(`${yard}.children.list.some((o) => o.name === "nachtvorn")`))
    .toBe(true);
  expect(await blech(page)).toEqual({
    tor: 4,
    gezeichnet: false,
    teile: Array.from({ length: 5 }, () => "nachtblech-hof"),
  });
  await offen(page, "&grafik=comic");
  expect(await blech(page)).toEqual({
    tor: 0,
    gezeichnet: true,
    teile: Array.from({ length: 5 }, () => "blechteile-hof"),
  });
});
