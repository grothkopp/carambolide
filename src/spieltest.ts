import courses from "./bahnen.json" with { type: "json" };
import { APRON } from "./bildraum";
import { launchSpeed } from "./zugpfeil";
import type { Locator, Page } from "@playwright/test";

type Pose = { x: number; y: number; angle: number; aiming: boolean };
const order = Object.keys(courses);

export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
  });
  return errors;
}

export async function pose(page: Page): Promise<Pose> {
  return page.evaluate(`(() => {
    const scene = window.game.scene.getScenes(true)[0];
    const car = scene.children.getByName("wagen");
    return { x: car.x, y: car.y, angle: car.rotation, aiming: scene.children.getByName("zugpfeil").visible };
  })()`);
}

export async function carScreen(page: Page): Promise<{ x: number; y: number }> {
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  return page.evaluate(`(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const scene = window.game.scene.getScenes(true)[0];
    const { car, view } = scene;
    const rect = window.game.canvas.getBoundingClientRect();
    const scale = rect.width / view.width;
    return { x: rect.left + (car.x - view.x) * scale, y: rect.top + (car.y - view.y) * scale };
  })()`);
}

export function carOnScreen(page: Page): Promise<boolean> {
  return page.evaluate(`(() => {
    const s = window.game.scene.getScenes(true)[0], at = s.view.screenOf(s.car), canvas = s.game.canvas;
    return at.x > 0 && at.x < canvas.clientWidth && at.y > 0 && at.y < canvas.clientHeight;
  })()`);
}

export async function unlockAll(page: Page) {
  await page.addInitScript((ids: string[]) => {
    for (const id of ids) localStorage.setItem(`restwert:langbahn:club:${id}:99:p`, "1");
  }, order);
}

export async function unlockFor(page: Page, id: string) {
  const idx = order.indexOf(id);
  if (idx <= 0) return;
  const prev = order[idx - 1];
  await page.addInitScript(
    (key: string) => localStorage.setItem(key, "1"),
    `restwert:langbahn:club:${prev}:99:p`,
  );
}

export async function selectWorld(atlas: Locator, label: string) {
  await atlas.locator(".welt-punkte").getByRole("button", { name: label, exact: true }).click();
}

export async function carPointer(page: Page, touch: boolean) {
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  let ox = 0,
    oy = 0;
  return async function point(type: "start" | "move" | "end" | "cancel", dx = 0, dy = 0) {
    if (type === "start") ({ x: ox, y: oy } = await carScreen(page));
    const px = ox + dx,
      py = oy + dy;
    if (cdp) {
      const types = {
        start: "touchStart",
        move: "touchMove",
        end: "touchEnd",
        cancel: "touchCancel",
      } as const;
      await cdp.send("Input.dispatchTouchEvent", {
        type: types[type],
        touchPoints: type === "end" || type === "cancel" ? [] : [{ x: px, y: py }],
      });
    } else if (type === "end") await page.mouse.up();
    else {
      await page.mouse.move(px, py);
      if (type === "start") await page.mouse.down();
    }
  };
}

export async function pointerFor(page: Page, touch: boolean, x: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  return async function point(type: "start" | "move" | "end" | "cancel", px = x, py = y) {
    if (touch) {
      const types = {
        start: "touchStart",
        move: "touchMove",
        end: "touchEnd",
        cancel: "touchCancel",
      } as const;
      await cdp.send("Input.dispatchTouchEvent", {
        type: types[type],
        touchPoints: type === "end" || type === "cancel" ? [] : [{ x: px, y: py }],
      });
    } else if (type === "end") await page.mouse.up();
    else {
      await page.mouse.move(px, py);
      if (type === "start") await page.mouse.down();
    }
  };
}

export async function sampleRoad(page: Page, y: number, x = 160) {
  return page.evaluate(
    async ({ x, y }) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const layer = window.game.textures.get("comic-szene") as import("phaser").Textures.CanvasTexture;
      const scale = window.game.canvas.width / 320;
      const inset = (layer.canvas.width - window.game.canvas.width) / 2;
      const col = inset + Math.floor((x + 0.5) * scale);
      return Array.from(
        { length: 17 },
        (_, i) => layer.context.getImageData(col, Math.floor((y + i - 8 + 0.5) * scale), 1, 1).data[0],
      );
    },
    { x, y: y + APRON },
  );
}

// Nominal pull on a 320 px screen for a target distance on level, dry ground.
// Invert the two linear sections either side of the red mark.
export function pullForRange(distance: number) {
  const speed = Math.sqrt(360 * distance);
  const red = 0.75,
    atRed = launchSpeed(red);
  const power =
    speed <= atRed ? (red * speed) / atRed : red + ((1 - red) * (speed - atRed)) / (launchSpeed(1) - atRed);
  return 3 + 87 * power;
}

export async function touchShot(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return async (x: number, y: number) => {
    const current = await pose(page);
    const origin = await carScreen(page);
    const dx = x - current.x,
      dy = y - current.y;
    const distance = Math.hypot(dx, dy);
    const scale = (pullForRange(distance) * page.viewportSize()!.width) / 320 / distance;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: origin.x, y: origin.y }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: origin.x - dx * scale, y: origin.y - dy * scale }],
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  };
}

// A distance from a stand-in check, where -1 says the stand-in is not loaded: as far as can be, so a check for
// "near" fails on it (-1 had passed `toBeLessThan(1)`).
export const geladen = (abstand: number) => (abstand < 0 ? Infinity : abstand);

// How far the game's own sheet of roadside animals is from the rendered strip `statt`, in the frames the strip
// holds: 0 when they are the strip's pictures, -1 when the strip is not loaded.
export function tierabstand(page: Page, statt: string, felder: string[]) {
  return page.evaluate<number>(`(() => {
    const t = window.game.scene.getScenes(true)[0].textures;
    if (!t.exists("${statt}")) return -1;
    const blatt = t.get("kleintiere"), bild = blatt.getSourceImage(), strip = t.get("${statt}").getSourceImage();
    let abstand = 0, zahl = 0;
    for (const [i, name] of ${JSON.stringify(felder)}.entries()) {
      const f = blatt.get(name), v = document.createElement("canvas");
      v.width = f.cutWidth;
      v.height = f.cutHeight;
      const g = v.getContext("2d");
      g.drawImage(strip, i * strip.height, 0, strip.height, strip.height, 0, 0, v.width, v.height);
      const a = g.getImageData(0, 0, v.width, v.height).data,
        b = bild.getContext("2d").getImageData(f.cutX, f.cutY, v.width, v.height).data;
      for (let k = 0; k < a.length; k++) abstand += Math.abs(a[k] - b[k]);
      zahl += a.length;
    }
    return abstand / zahl;
  })()`);
}
