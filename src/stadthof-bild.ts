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
    g.fillStyle(0xffeaad, 0.14).fillTriangle(x - 6, vy + 14, x - 18, vy + 52, x + 2, vy + 52);
    g.fillStyle(0xffeaad, 0.14).fillTriangle(x + 6, vy + 14, x - 2, vy + 52, x + 18, vy + 52);
    g.fillStyle(0xff5242, 0.24).fillCircle(x - 5, vy - 17, 6);
    g.fillCircle(x + 5, vy - 17, 6);
    g.fillStyle(INK, 0.45).fillRoundedRect(x - 8, vy - 14, 21, 32, 3);
    g.fillStyle(INK).fillRoundedRect(x - 10, vy - 18, 20, 34, 3);
    g.fillStyle(body).fillRoundedRect(x - 8.5, vy - 16.5, 17, 31, 2);
    g.fillStyle(roof).fillRect(x - 7, vy - 15, 14, 19);
    g.fillStyle(0x283645).fillRect(x - 7, vy + 5, 14, 5);
    g.fillStyle(0xfff4bd).fillRect(x - 7, vy + 12, 4, 2.5);
    g.fillRect(x + 3, vy + 12, 4, 2.5);
    g.fillStyle(0xff4a3a).fillRect(x - 7, vy - 16, 4, 2);
    g.fillRect(x + 3, vy - 16, 4, 2);
  }
}

// The platform's two warning lamps: red and flashing while a boxcar stands at the crossing.
export function drawWarnLamps(
  g: Phaser.GameObjects.Graphics,
  { base, danger, pulse }: { base: number; danger: boolean; pulse: boolean },
) {
  const lamp = danger ? (pulse ? 0xff4b3e : 0x702220) : 0xffcf61;
  for (const ly of [base - 23, base + 23]) {
    if (!danger || pulse) g.fillStyle(lamp, 0.24).fillCircle(133, ly, 12);
    g.fillStyle(INK).fillCircle(133, ly, 4.5);
    g.fillStyle(lamp).fillCircle(133, ly, 2.8);
  }
}

export function drawBoxcars(
  g: Phaser.GameObjects.Graphics,
  state: { x: number; base: number; height: number; danger: boolean; pulse: boolean },
  ys: number[],
) {
  const { x, height } = state;
  drawWarnLamps(g, state);
  for (const y of ys) {
    if (y < -520 || y > height + 520) continue;
    g.fillStyle(INK, 0.48).fillRect(x - 10, y - 21, 24, 48);
    g.fillStyle(INK).fillRect(x - 13, y - 29, 26, 52);
    g.fillStyle(0x88352d).fillRect(x - 11.5, y - 27.5, 23, 49);
    g.fillStyle(0xb65242).fillRect(x - 10, y - 27.5, 20, 43);
    g.fillStyle(0x5c2420);
    for (let ry = y - 24; ry < y + 18; ry += 8) g.fillRect(x - 9, ry, 18, 1.5);
  }
}

const BEAMS = [
  [62, 17, 0.045],
  [46, 11, 0.06],
  [29, 6.5, 0.085],
] as const;

// The car is a model seen from a slant: 0.78 foreshortens the ground and the lamps sit above it.
const LAMP = { front: 14.5, side: 5, lift: 4 };

// The graphics studies light the ground themselves and switch the drawn cones off.
export const kegel = { an: true };

export function drawCarHeadlights(
  g: Phaser.GameObjects.Graphics,
  car: { x: number; y: number; rotation: number; altitude?: number },
) {
  if (!kegel.an) return;
  const fx = Math.cos(car.rotation),
    fy = Math.sin(car.rotation),
    ground = Math.hypot(fx, fy / 0.78),
    c = fx / ground,
    s = fy / 0.78 / ground;
  for (let side = -1; side <= 1; side += 2) {
    const ox = car.x + c * LAMP.front - s * side * LAMP.side,
      oy = car.y + 0.78 * (s * LAMP.front + c * side * LAMP.side) - LAMP.lift - (car.altitude ?? 0),
      bx = Math.cos(car.rotation + side * 0.07),
      by = Math.sin(car.rotation + side * 0.07);
    for (const [reach, half, alpha] of BEAMS)
      g.fillStyle(0xffe8a8, alpha).fillTriangle(
        ox,
        oy,
        ox + bx * reach - by * half,
        oy + by * reach + bx * half,
        ox + bx * reach + by * half,
        oy + by * reach - bx * half,
      );
    // Driving away from the viewer, the lamps are behind the bonnet and only their light shows.
    if (s > -0.3) g.fillStyle(0xfff8dc, 0.92).fillCircle(ox, oy, 1.7);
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
