import { APRON } from "./bildraum";
import { launchSpeed } from "./zugpfeil";
import type { Page } from "@playwright/test";

type Pose = { x: number; y: number; angle: number; aiming: boolean };

export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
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
  const touch = await pointerFor(page, true, 230, 420);
  return async (x: number, y: number) => {
    const current = await pose(page);
    const dx = x - current.x,
      dy = y - current.y;
    const distance = Math.hypot(dx, dy);
    const scale = (pullForRange(distance) * page.viewportSize()!.width) / 320 / distance;
    await touch("start");
    await touch("move", 230 - dx * scale, 420 - dy * scale);
    await touch("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  };
}
