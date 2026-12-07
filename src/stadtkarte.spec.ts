import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { geladen, tierabstand } from "./spieltest";

// The city's maps are painted from the night render (Stefan, 7 December 2026: mood N8, a rainy night under sodium
// lamps). What the game still drew itself stood out on them and is a rendered picture while the map shows.
test.use({ viewport: { width: 667, height: 375 } });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";
const notiz = JSON.parse(
  readFileSync(new URL("./assets/studie/hinterhof-nacht-quer.json", import.meta.url), "utf8"),
) as { leben: { fenster: number[][] } };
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
  await expect
    .poll(async () => geladen(await tierabstand(page, "nachtkleintiere", STADTTIERE)))
    .toBeLessThan(1);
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

// The painted city is not a still picture (Stefan, 7 December 2026): the light behind single windows goes off and
// on, each a picture of that window dark over the map, and one street lamp of the course flickers, the map without
// its light laid over it for a moment.
const leben = (page: Page) =>
  page.evaluate<{ fenster: number[]; lampe: number | null }>(`(() => {
    const liste = ${yard}.children.list;
    return {
      fenster: liste.filter((o) => o.name === "fensteraus").map((o) => o.alpha),
      lampe: liste.find((o) => o.name === "lampeaus")?.alpha ?? null,
    };
  })()`);

test("Hinter den Fenstern geht das Licht aus und an, und eine Laterne flackert", async ({ page }) => {
  test.setTimeout(60_000);
  await offen(page);
  await expect.poll(async () => (await leben(page)).fenster.length).toBe(notiz.leben.fenster.length);
  const vorher = await leben(page);
  expect(vorher.lampe).not.toBeNull();
  // Some windows are dark from the start, most are lit.
  const dunkel = vorher.fenster.filter((a) => a === 1).length;
  expect(dunkel).toBeGreaterThan(0);
  expect(dunkel).toBeLessThan(vorher.fenster.length / 2);
  await expect
    .poll(
      async () => (await leben(page)).fenster.some((a, i) => Math.round(a) !== Math.round(vorher.fenster[i])),
      {
        timeout: 20_000,
      },
    )
    .toBe(true);
  // The lamp burns at most 14 s between two fits.
  await page.waitForFunction(
    `${yard}.children.list.find((o) => o.name === "lampeaus").alpha === 1`,
    undefined,
    {
      timeout: 20_000,
      polling: "raf",
    },
  );
});

test.describe("bei reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce" });
  test("bleiben Fenster und Laterne, wie die Karte sie malt", async ({ page }) => {
    await offen(page);
    await expect
      .poll(() => page.evaluate(`${yard}.children.list.some((o) => o.name === "nachtvorn")`))
      .toBe(true);
    expect(await leben(page)).toEqual({ fenster: [], lampe: null });
  });
});
