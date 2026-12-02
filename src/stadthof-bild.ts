import type Phaser from "phaser";

const INK = 0x292331;
const INK_HEX = "#292331";

export type TrainCar = { readonly offset: number; readonly length: number; readonly tall: boolean };

export function paintCrosswalk(ctx: CanvasRenderingContext2D, x: number, base: number, height: number) {
  ctx.fillStyle = "rgba(74, 68, 82, 0.78)";
  ctx.fillRect(x - 15, 6, 30, height - 12);
  ctx.fillStyle = "rgba(255, 241, 207, 0.85)";
  for (let y = base - 22; y <= base + 22; y += 9) ctx.fillRect(x - 11, y, 22, 4);
  ctx.fillStyle = "rgba(255, 207, 97, 0.75)";
  ctx.fillRect(x - 15, 8, 1.4, height - 16);
  ctx.fillRect(x + 13.6, 8, 1.4, height - 16);
}

export function paintDepotTracks(ctx: CanvasRenderingContext2D, base: number) {
  for (const ry of [base - 42, base + 24]) {
    ctx.fillStyle = "rgba(92, 81, 80, 0.65)";
    for (let x = 22; x <= 298; x += 10) ctx.fillRect(x, ry - 9, 3, 18);
    ctx.fillStyle = "#c8c7c2";
    ctx.fillRect(18, ry - 6, 284, 1.8);
    ctx.fillRect(18, ry + 5, 284, 1.8);
    ctx.fillStyle = "rgba(41, 35, 49, 0.55)";
    ctx.fillRect(18, ry - 4.2, 284, 1);
    ctx.fillRect(18, ry + 6.8, 284, 1);
  }
  ctx.fillStyle = "rgba(255, 207, 97, 0.85)";
  for (const gx of [96, 218]) ctx.fillRect(gx - 2, base - 60, 4, 10);
}

export function paintRailFloor(
  ctx: CanvasRenderingContext2D,
  x: number,
  base: number,
  height: number,
  flatcars: number[],
) {
  ctx.fillStyle = "rgba(93, 81, 80, 0.88)";
  ctx.fillRect(x - 16, 4, 32, height - 8);
  ctx.fillStyle = "#4a3933";
  for (let y = 8; y < height - 6; y += 7) ctx.fillRect(x - 12, y, 24, 2.5);
  ctx.fillStyle = "#d4d6d2";
  ctx.fillRect(x - 8, 4, 2, height - 8);
  ctx.fillRect(x + 6, 4, 2, height - 8);
  ctx.fillStyle = INK_HEX;
  ctx.fillRect(109, base - 16, 30, 32);
  ctx.fillStyle = "#988e88";
  ctx.fillRect(111, base - 14, 26, 28);
  ctx.fillStyle = "#c9bca8";
  ctx.fillRect(128, base - 14, 9, 28);
  ctx.fillStyle = "#ffcf61";
  for (let y = base - 12; y <= base + 8; y += 6) ctx.fillRect(134, y, 3, 3.5);
  for (const y of flatcars) {
    if (y + 24 < 2 || y - 24 > height - 2) continue;
    ctx.fillStyle = INK_HEX;
    ctx.fillRect(x - 11, y - 24, 22, 48);
    ctx.fillStyle = "#6e6050";
    ctx.fillRect(x - 9.5, y - 22.5, 19, 45);
    ctx.fillStyle = "#ffcf61";
    for (const sx of [-9, 6.5]) {
      ctx.fillRect(x + sx, y - 22, 2.5, 4);
      ctx.fillRect(x + sx, y + 18, 2.5, 4);
    }
  }
}

export function paintPitFloor(
  ctx: CanvasRenderingContext2D,
  pit: { x: number; base: number; w: number; h: number; height: number },
  bridgeOpen: boolean,
) {
  const { x, base, w, h, height } = pit;
  ctx.fillStyle = "rgba(41, 35, 49, 0.18)";
  ctx.fillRect(x - w - 34, 8, 12, height - 16);
  ctx.fillRect(x + w + 22, 8, 12, height - 16);
  ctx.fillStyle = INK_HEX;
  ctx.fillRect(x - w - 2, base - h - 2, 2 * w + 4, 2 * h + 4);
  ctx.fillStyle = "#3a2f39";
  ctx.fillRect(x - w, base - h, 2 * w, 2 * h);
  ctx.fillStyle = "#524249";
  ctx.fillRect(x - w + 3, base - h + 3, 2 * w - 6, 7);
  ctx.fillStyle = "#ffcf61";
  for (let sx = x - w; sx < x + w - 4; sx += 8) {
    ctx.fillRect(sx, base - h - 2, 4, 2);
    ctx.fillRect(sx, base + h, 4, 2);
  }
  if (!bridgeOpen) return;
  const span = 2 * w + 2;
  ctx.fillStyle = INK_HEX;
  ctx.fillRect(x - w - 2, base - 20, span + 2, 40);
  ctx.fillStyle = "#7c8687";
  ctx.fillRect(x - w - 1, base - 18.5, span, 37);
  ctx.fillStyle = "#ffcf61";
  ctx.fillRect(x - w - 1, base - 18.5, span, 2.5);
  ctx.fillRect(x - w - 1, base + 16, span, 2.5);
}

export function drawVans(g: Phaser.GameObjects.Graphics, x: number, height: number, ys: number[]) {
  for (let i = 0; i < ys.length; i++) {
    const vy = ys[i];
    if (vy < -18 || vy > height + 18) continue;
    const body = i === 0 ? 0xe08d3c : 0x2e7d7b;
    const roof = i === 0 ? 0xf5bc64 : 0x62b4ab;
    g.fillStyle(INK, 0.32).fillRoundedRect(x - 8, vy - 14, 21, 32, 3);
    g.fillStyle(INK).fillRoundedRect(x - 10, vy - 18, 20, 34, 3);
    g.fillStyle(body).fillRoundedRect(x - 8.5, vy - 16.5, 17, 31, 2);
    g.fillStyle(roof).fillRect(x - 7, vy - 15, 14, 19);
    g.fillStyle(0x3a4d57).fillRect(x - 7, vy + 5, 14, 5);
    g.fillStyle(0xffeb88).fillRect(x - 7, vy + 12, 4, 2.5);
    g.fillRect(x + 3, vy + 12, 4, 2.5);
    g.fillStyle(0xd94e3f).fillRect(x - 7, vy - 16, 4, 2);
    g.fillRect(x + 3, vy - 16, 4, 2);
  }
}

export function drawBoxcars(
  g: Phaser.GameObjects.Graphics,
  state: { x: number; base: number; height: number; danger: boolean; pulse: boolean },
  ys: number[],
) {
  const { x, base, height, danger, pulse } = state;
  for (const ly of [base - 23, base + 23]) {
    g.fillStyle(INK).fillCircle(133, ly, 4.5);
    g.fillStyle(danger ? (pulse ? 0xff4b3e : 0x702220) : 0xffcf61).fillCircle(133, ly, 2.8);
  }
  for (const y of ys) {
    if (y + 24 < 2 || y - 24 > height - 2) continue;
    g.fillStyle(INK, 0.36).fillRect(x - 10, y - 21, 24, 48);
    g.fillStyle(INK).fillRect(x - 13, y - 29, 26, 52);
    g.fillStyle(0x9a3d33).fillRect(x - 11.5, y - 27.5, 23, 49);
    g.fillStyle(0xc55c47).fillRect(x - 10, y - 27.5, 20, 43);
    g.fillStyle(0x702d26);
    for (let ry = y - 24; ry < y + 18; ry += 8) g.fillRect(x - 9, ry, 18, 1.5);
  }
}

export function drawRaisedBridge(
  g: Phaser.GameObjects.Graphics,
  x: number,
  base: number,
  w: number,
  progress: number,
) {
  const reach = Math.max(6, (2 * w + 2) * progress);
  const lift = (1 - progress) * 14;
  g.fillStyle(INK).fillRect(x - w - 2, base - 16 - lift, reach + 2, 32);
  g.fillStyle(0x7c8687).fillRect(x - w - 1, base - 14.5 - lift, reach, 29);
  g.fillStyle(0xffcf61).fillRect(x - w - 1, base - 14.5 - lift, reach, 2.5);
  g.fillRect(x - w - 1, base + 12 - lift, reach, 2.5);
}
