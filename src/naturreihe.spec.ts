import { expect, test } from "@playwright/test";
import { geladen } from "./spieltest";

// The drawn palms on the jungle's road looked ugly beside the painted map, and the desert's cacti should be rendered
// too (Stefan, 7 December 2026): while a painted map shows, the row of breakables holds the rendered plants, and
// with the game's own picture the drawn ones.
test.use({ viewport: { width: 667, height: 375 } });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";

// How far the row's sheet lies from the rendered one, as the mean difference per channel; -1 if none is loaded.
const abstand = (page: Page, welt: string, licht: string) =>
  page.evaluate<number>(`(() => {
    const t = ${yard}.textures;
    if (!t.exists("${licht}reihe-${welt}") || !t.exists("kaputtreihe-${welt}")) return -1;
    const bild = t.get("kaputtreihe-${welt}").getSourceImage(), v = document.createElement("canvas");
    v.width = bild.width;
    v.height = bild.height;
    const g = v.getContext("2d");
    g.drawImage(t.get("${licht}reihe-${welt}").getSourceImage(), 0, 0, v.width, v.height);
    const a = g.getImageData(0, 0, v.width, v.height).data, b = bild.getContext("2d").getImageData(0, 0, v.width, v.height).data;
    let summe = 0;
    for (let i = 0; i < a.length; i++) summe += Math.abs(a[i] - b[i]);
    return summe / a.length;
  })()`);

for (const [bahn, welt, licht] of [
  ["seilfaehre", "dschungel", "dschungel"],
  ["staubtrichter", "wueste", "nachmittag"],
]) {
  test(`Die Reihe zum Umfahren ist auf ${bahn} gerendert, solange die gemalte Karte liegt`, async ({
    page,
  }) => {
    const offen = async (zusatz = "") => {
      await page.goto(`/examples/restwert/?bahn=${bahn}${zusatz}`);
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
    };
    await offen();
    await expect.poll(async () => geladen(await abstand(page, welt, licht))).toBeLessThan(1);
    // With the game's own picture the rendered row does not even load.
    await offen("&grafik=comic");
    expect(await abstand(page, welt, licht)).toBe(-1);
  });
}
