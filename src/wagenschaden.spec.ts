import { expect, test } from "./deutscher-spieltest";
import { anlauf } from "./anfahrten";
import { collectErrors, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Harte Bandentreffer verbeulen den Wagen in Stufen und lassen Teile liegen", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  const height = await page.evaluate<number>(`${yard}.ground.height`);
  const [tee, bend] = anlauf("hof", height).punkte;
  const stand = () =>
    page.evaluate<{ beulen: number; teile: number; bild: string }>(`(() => {
      const s = ${yard};
      const wagen = s.children.list.find((o) => o.texture?.key.startsWith("anlaufwagen") && o.visible);
      return { beulen: s.wear.beulen, teile: s.wear.teile.liegen.length, bild: wagen.texture.key };
    })()`);
  expect(await stand()).toEqual({ beulen: 0, teile: 0, bild: "anlaufwagen" });

  const flick = await touchShot(page);
  const quer = { x: -(bend.y - tee.y), y: bend.x - tee.x },
    lang = Math.hypot(quer.x, quer.y);
  let letzter = 0;
  for (let i = 0; i < 6 && letzter < 3; i++) {
    const { x, y } = await page.evaluate<{ x: number; y: number }>(
      `({ x: ${yard}.car.x, y: ${yard}.car.y })`,
    );
    await flick(x + (400 * quer.x) / lang, y + (400 * quer.y) / lang);
    const jetzt = (await stand()).beulen;
    expect(jetzt).toBeGreaterThanOrEqual(letzter);
    letzter = jetzt;
  }
  const kaputt = await stand();
  expect(kaputt.beulen).toBeGreaterThanOrEqual(3);
  expect(kaputt.teile).toBe(kaputt.beulen - 1);
  expect(kaputt.bild).toBe("anlaufwagen-s" + kaputt.beulen);
  // A CanvasTexture reads the whole sheet back at every new level: 30 to 118 ms on a wide screen (4 December 2026).
  expect(await page.evaluate(`"imageData" in window.game.textures.get("${kaputt.bild}")`)).toBe(false);

  await page.evaluate(`${yard}.restart(); void 0`);
  await page.waitForTimeout(200);
  expect(await stand()).toEqual({ beulen: 0, teile: 0, bild: "anlaufwagen" });
  expect(errors).toEqual([]);
});
