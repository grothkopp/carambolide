import { APRON } from "./bildraum";
import type { Page } from "@playwright/test";
import { shoot } from "../../tests/game";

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
  await shoot(page);
  return page.evaluate(
    ({ x, y }) => {
      const shot = window.shot,
        canvas = window.game.canvas,
        density = shot.width / canvas.clientWidth,
        scale = Math.max(shot.width / 320, shot.height / ((320 * canvas.height) / canvas.width)),
        [left, top] = getComputedStyle(canvas).objectPosition.split(" ").map(parseFloat);

      return Array.from({ length: 17 }, (_, i) => {
        const col = Math.floor((x + 0.5) * scale + left * density),
          row = Math.floor((y + i - 8 + 0.5) * scale + top * density);
        return shot.data[(row * shot.width + col) * 4];
      });
    },
    { x, y: y + APRON },
  );
}

export async function touchShot(page: Page) {
  const touch = await pointerFor(page, true, 230, 420);
  return async (x: number, y: number) => {
    const current = await pose(page);
    const dx = x - current.x,
      dy = y - current.y;
    const distance = Math.hypot(dx, dy);
    const scale = ((3 + 87 * Math.sqrt(distance / 360)) * page.viewportSize()!.width) / 320 / distance;
    await touch("start");
    await touch("move", 230 - dx * scale, 420 - dy * scale);
    await touch("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  };
}
