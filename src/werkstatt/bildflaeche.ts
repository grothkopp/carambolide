import { tipperFrame } from "../sandgrube";
import type { ComicRenderer } from "../comic-renderer";
import type { SandTracks } from "../fahrspuren";
import { DETAIL, APRON, BOTTOM, WIDTH } from "../bildraum";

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

export function deckPicture(renderer: ComicRenderer, mesh: string, tracks: SandTracks) {
  const yard = surface(WIDTH, 180 + APRON + BOTTOM);
  renderer.render(yard, 180, [{ mesh, x: 160, y: 108, size: 8 }], null, tracks);
  const deck = surface(70, 36);
  deck.drawImage(
    yard.canvas,
    125 * DETAIL,
    (90 + APRON) * DETAIL,
    deck.canvas.width,
    deck.canvas.height,
    0,
    0,
    deck.canvas.width,
    deck.canvas.height,
  );
  return deck.canvas;
}
