import { expect, test } from "./deutscher-spieltest";
import { anlauf } from "./anfahrten";
import { collectErrors, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Harte Bandentreffer verbeulen den Wagen in Stufen und lassen Teile liegen", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hof&grafik=comic");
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
  // The parts lie above the 3D layer that draws the car and the tow truck: one either stands on is hidden.
  const sichtbar = (wer: "car" | "truck", wohin: "drauf" | "weg") =>
    page.evaluate<boolean>(`(async () => {
      const s = ${yard}, teil = s.wear.teile.liegen[0];
      const wer = "${wer}" === "car" ? s.car : s.children.getByName("abschlepper").setVisible(true);
      wer.setPosition(teil.x + ("${wohin}" === "drauf" ? 2 : 200), teil.y);
      await new Promise((r) => setTimeout(r, 100));
      return teil.visible;
    })()`);
  expect(await sichtbar("truck", "drauf")).toBe(false);
  expect(await sichtbar("truck", "weg")).toBe(true);
  await page.evaluate(`${yard}.children.getByName("abschlepper").setVisible(false); void 0`);
  expect(await sichtbar("car", "drauf")).toBe(false);
  expect(await sichtbar("car", "weg")).toBe(true);
  // A CanvasTexture reads the whole sheet back at every new level: 30 to 118 ms on a wide screen (4 December 2026).
  expect(await page.evaluate(`"imageData" in window.game.textures.get("${kaputt.bild}")`)).toBe(false);

  await page.evaluate(`${yard}.restart(); void 0`);
  await page.waitForTimeout(200);
  expect(await stand()).toEqual({ beulen: 0, teile: 0, bild: "anlaufwagen" });
  expect(errors).toEqual([]);
});
