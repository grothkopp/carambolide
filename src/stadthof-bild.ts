import type Phaser from "phaser";

const INK = 0x292331;
const INK_HEX = "#292331";

const VAN_COLORS = [
  [0xe08d3c, 0xf5bc64],
  [0x2e7d7b, 0x62b4ab],
  [0xd4c3a3, 0xf1e6cf],
  [0xb84c3d, 0xdc775c],
] as const;

export function paintCrosswalk(ctx: CanvasRenderingContext2D, x: number, base: number) {
  ctx.fillStyle = "rgba(255, 241, 207, 0.88)";
  for (let y = base - 22; y <= base + 22; y += 9) ctx.fillRect(x - 11, y, 22, 4);
}

export function paintRailFloor(
  ctx: CanvasRenderingContext2D,
  x: number,
  base: number,
  height: number,
  flatcars: number[],
) {
  ctx.fillStyle = INK_HEX;
  ctx.fillRect(109, base - 16, 30, 32);
  ctx.fillStyle = "#988e88";
  ctx.fillRect(111, base - 14, 26, 28);
  ctx.fillStyle = "#c9bca8";
  ctx.fillRect(128, base - 14, 9, 28);
  ctx.fillStyle = "#ffcf61";
  for (let y = base - 12; y <= base + 8; y += 6) ctx.fillRect(134, y, 3, 3.5);
  for (const y of flatcars) {
    if (y + 28 < 0 || y - 28 > height) continue;
    ctx.fillStyle = INK_HEX;
    ctx.fillRect(x - 2, y - 32, 4, 64);
    ctx.fillRect(x - 11, y - 24, 22, 48);
    ctx.fillStyle = "#6e6050";
    ctx.fillRect(x - 9.5, y - 22.5, 19, 45);
    ctx.fillStyle = "#5c4f42";
    for (let py = y - 16; py <= y + 16; py += 8) ctx.fillRect(x - 9, py, 18, 1);
    ctx.fillStyle = "#ffcf61";
    for (const sx of [-9, 6.5]) {
      ctx.fillRect(x + sx, y - 22, 2.5, 4);
      ctx.fillRect(x + sx, y + 18, 2.5, 4);
    }
  }
}

export function drawOuterFlatcars(
  g: Phaser.GameObjects.Graphics,
  x: number,
  height: number,
  flatcars: number[],
) {
  for (const y of flatcars) {
    if (y < -520 || y > height + 520) continue;
    if (y - 24 >= 0 && y + 24 <= height) continue;
    g.fillStyle(INK).fillRect(x - 2, y - 32, 4, 64);
    g.fillStyle(INK).fillRect(x - 11, y - 24, 22, 48);
    g.fillStyle(0x6e6050).fillRect(x - 9.5, y - 22.5, 19, 45);
    g.fillStyle(0x5c4f42);
    for (let py = y - 16; py <= y + 16; py += 8) g.fillRect(x - 9, py, 18, 1);
    g.fillStyle(0xffcf61);
    for (const sx of [-9, 6.5]) {
      g.fillRect(x + sx, y - 22, 2.5, 4);
      g.fillRect(x + sx, y + 18, 2.5, 4);
    }
  }
}

export function paintPitFloor(
  ctx: CanvasRenderingContext2D,
  pit: { x: number; base: number; w: number; h: number },
  bridgeOpen: boolean,
) {
  const { x, base, w, h } = pit;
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

export function drawVans(g: Phaser.GameObjects.Graphics, x: number, height: number, ys: number[], shift = 0) {
  for (let i = 0; i < ys.length; i++) {
    const vy = ys[i];
    if (vy < -520 || vy > height + 520) continue;
    const [body, roof] =
      VAN_COLORS[(((i - shift) % VAN_COLORS.length) + VAN_COLORS.length) % VAN_COLORS.length];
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
    if (y < -520 || y > height + 520) continue;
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
