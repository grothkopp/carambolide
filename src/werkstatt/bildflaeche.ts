import { tipperFrame } from "../sandgrube";
import { DETAIL, APRON } from "../bildraum";

export function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width * DETAIL;
  canvas.height = height * DETAIL;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Canvas 2D unavailable");
  return context;
}

export function tipperSheet(yard: HTMLCanvasElement, height: number, draw: (progress: number) => void) {
  const f = tipperFrame,
    width = f.width * DETAIL,
    h = f.height * DETAIL;
  const ctx = surface(f.width * 3, f.height * 3);
  for (let i = 0; i < f.count; i++) {
    draw(i / (f.count - 1));
    ctx.drawImage(
      yard,
      f.x * DETAIL,
      (height * 0.6 + APRON + f.y) * DETAIL,
      width,
      h,
      (i % 3) * width,
      Math.floor(i / 3) * h,
      width,
      h,
    );
  }
  return ctx.canvas;
}
