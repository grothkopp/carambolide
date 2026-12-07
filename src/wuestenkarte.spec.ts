import { expect, test } from "@playwright/test";
import { collectErrors } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";

// The desert stands in its afternoon (Stefan, 7 December 2026: light L2 of the vault's
// `Work/Grafikstudie/Wuestenwelt`): its sprites come from the sheets rendered under that sun, and what moves in its
// yards shows as a sprite, the loading yard's deck and the tipper's skip by their pitch. The skatepark elements,
// which no picture holds, are still the game's own, on a layer around them.
test("Die Wüste liegt im Nachmittagslicht, mit Bus, Rampe und Kipper als Bildern", async ({ page }) => {
  const tag = () =>
    page.evaluate<{ blaetter: string[]; kegel: boolean; bilder: string[]; skatepark: boolean }>(`(() => {
      const liste = ${yard}.children.list, figuren = liste.filter((o) => o.name === "nachtfigur" && o.visible);
      return {
        blaetter: [...new Set(figuren.map((o) => o.texture.key))].sort(),
        kegel: liste.some((o) => o.texture?.key === "nachtkegel" && o.visible),
        bilder: figuren.map((o) => String(o.frame.name)),
        skatepark: liste.some((o) => o.name === "anlauf-skatepark" && o.visible),
      };
    })()`);
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await page.waitForFunction(bereit);
  await expect
    .poll(async () => (await tag()).blaetter)
    .toEqual(["nachtteile-nachmittag", "nachtwagen-dunkel", "nachtwagen-hell", "nachtwueste-nachmittag"]);
  // The bus holds the deck up: both stand in their first pose.
  expect(await tag()).toMatchObject({
    kegel: false,
    skatepark: false,
    bilder: expect.arrayContaining(["bus:7", "groundDock240-deck:0"]),
  });
  // Knocked away, the bus has slipped through its arc and the deck lies down.
  await page.evaluate(`${yard}.jump.latch.moving = true`);
  await expect
    .poll(async () => (await tag()).bilder)
    .toEqual(expect.arrayContaining(["bus:0", "groundDock240-deck:5"]));
  await page.goto("/examples/restwert/?bahn=kippwerk");
  await page.waitForFunction(bereit);
  await expect
    .poll(async () => (await tag()).bilder)
    .toEqual(expect.arrayContaining(["tipperBed:0", "quarryGravel:0", expect.stringMatching(/^chock:/)]));
  expect((await tag()).skatepark).toBe(true);
  await page.evaluate(`${yard}.pit.release()`);
  await expect.poll(async () => (await tag()).bilder).toContain("tipperBed:5");
  expect(errors).toEqual([]);
});

// The raised deck leans on the bus in front of it, so it reads as a ramp propped on the bus (Stefan, 7 December 2026:
// under the bus it lay in the bus's shadow and could not be made out); once it has fallen it lies under everything.
test("Die aufgestellte Rampe steht vor dem Bus, die gefallene liegt unter allem", async ({ page }) => {
  const tiefe = () =>
    page.evaluate<{ bus: number; deck: number; deckbild: string }>(`(() => {
      const figuren = ${yard}.children.list.filter((o) => o.name === "nachtfigur" && o.visible),
        bild = (name) => figuren.find((o) => String(o.frame.name).startsWith(name + ":"));
      const bus = bild("bus"), deck = bild("groundDock240-deck");
      return { bus: bus?.depth ?? -1, deck: deck?.depth ?? -1, deckbild: String(deck?.frame.name) };
    })()`);
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await page.waitForFunction(bereit);
  await expect.poll(async () => (await tiefe()).deck).toBeGreaterThan(0);
  const oben = await tiefe();
  expect(oben.deck).toBeGreaterThan(oben.bus);
  await page.evaluate(`${yard}.jump.latch.moving = true`);
  await expect.poll(async () => (await tiefe()).deckbild).toBe("groundDock240-deck:5");
  const unten = await tiefe();
  expect(unten.deck).toBeLessThan(unten.bus);
});

// Without WebGL the comic layer never runs, and the sprites of a rendered picture are drawn from its models: the
// drums and tyres of a course would stand in the way unseen. So such a browser keeps the game's own picture.
test("Ohne WebGL bleibt das Bild des Spiels, mit seinen Requisiten", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(`const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.includes("webgl") ? null : original.call(this, type, ...args);
    };`);
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction(bereit);
  await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "canvas");
  await page.waitForTimeout(1500);
  expect(
    await page.evaluate(`(() => {
      const liste = ${yard}.children.list;
      return {
        kacheln: liste.filter((o) => /^nachtrender-/.test(o.texture?.key ?? "")).length,
        waende: liste.some((o) => o.name === "anlauf-waende" && o.visible),
        requisiten: liste.some((o) => o.name === "kleinteile" && o.visible),
      };
    })()`),
  ).toEqual({ kacheln: 0, waende: true, requisiten: true });
  expect(errors).toEqual([]);
});
