import { expect, test, type Page } from "@playwright/test";
import { collectErrors, pose, touchShot } from "./spieltest";

// The two live-lit studies are opt-in: `?grafik=misch` lights Backlot's layers rendered ahead, `?grafik=live`
// draws and lights any city course from its geometry. Both put the lit scene under the game and the car, drawn
// live, at the car's depth; without the parameter and outside their courses the game's picture stays.
const yard = "window.game.scene.getScenes(true)[0]";
type Lage = {
  szene: boolean;
  wagen: boolean;
  hell: number;
  wagenpixel: number;
  waende: boolean;
  alt: boolean;
};
const lage = (page: Page) =>
  page.evaluate<Lage | null>(`(() => {
    const s = ${yard}, szene = s.children.getByName("livelicht-szene"), wagen = s.children.getByName("livelicht-wagen");
    if (!szene) return null;
    const summe = (bild, was) => {
      const d = bild.texture.getSourceImage().getContext("2d").getImageData(0, 0, bild.width, bild.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4 * 97) n += was(d, i);
      return n;
    };
    return {
      szene: szene.visible, wagen: wagen.visible,
      hell: summe(szene, (d, i) => d[i] + d[i + 1] + d[i + 2]),
      wagenpixel: summe(wagen, (d, i) => (d[i + 3] > 128 ? 1 : 0)),
      waende: s.children.list.filter((o) => o.name === "anlauf-waende").some((o) => o.visible),
      alt: s.children.getByName("anlaufwagen").visible,
    };
  })()`);
const open = async (page: Page, query: string) => {
  await page.goto("/examples/restwert/?" + query);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
};

for (const [art, viewport] of [
  ["misch", { width: 667, height: 375 }],
  ["misch", { width: 375, height: 667 }],
  ["live", { width: 667, height: 375 }],
  ["live", { width: 375, height: 667 }],
] as const)
  test.describe(`grafik=${art}, ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, reducedMotion: "reduce" });
    test("Die Szene liegt beleuchtet unter dem Spiel, der Wagen live gezeichnet darüber", async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await open(page, "bahn=hinterhof&grafik=" + art);
      await expect.poll(async () => (await lage(page))?.szene).toBe(true);
      await page.waitForTimeout(600);
      const vorher = (await lage(page))!;
      // A lit picture, not a black one; the car on its own sheet; the game's banks and approach car hidden.
      expect(vorher.hell).toBeGreaterThan(20000);
      expect(vorher).toMatchObject({ wagen: true, waende: false, alt: false });
      expect(vorher.wagenpixel).toBeGreaterThan(3);
      const tee = await pose(page);
      await (
        await touchShot(page)
      )(tee.x + 60, tee.y);
      expect((await pose(page)).x).toBeGreaterThan(tee.x + 20);
      expect((await lage(page))!.wagen).toBe(true);
      expect(errors).toEqual([]);
    });
  });

test("Ohne den Parameter gibt es die Ebenen nicht, und außerhalb der Stadt bleiben sie aus", async ({
  page,
}) => {
  await open(page, "bahn=hinterhof");
  expect(await lage(page)).toBeNull();
  await open(page, "bahn=hof&grafik=live");
  expect(await lage(page)).toMatchObject({ szene: false, waende: true });
  // The mixed study has layers for Backlot only; the fully live one builds any city course.
  await open(page, "bahn=lieferfenster&grafik=misch");
  await page.waitForTimeout(1500);
  expect(await lage(page)).toMatchObject({ szene: false, waende: true });
  await open(page, "bahn=lieferfenster&grafik=live");
  expect(await lage(page)).toMatchObject({ szene: true, waende: false });
});
