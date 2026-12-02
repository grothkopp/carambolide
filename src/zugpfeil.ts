import { WIDTH } from "./bildraum";
import { firstContact, type Fixture } from "./hofplan";
import type { Hofkamera } from "./hofkamera";
import type Phaser from "phaser";

const MAX_PULL = 90,
  DEAD_ZONE = 3;
export const MAX_SPEED = 444;
// The first three quarters keep the putting scale. Only the red part of the arrow adds extra torque.
export function launchSpeed(power: number) {
  return 360 * power + (MAX_SPEED - 360) * Math.max(0, 4 * power - 3);
}
export function fullPullPixels(width: number, height: number) {
  return Math.min((width * MAX_PULL) / WIDTH, height * 0.46, 270);
}

export function pullAim(canvas: HTMLCanvasElement, dx: number, dy: number) {
  const scale = WIDTH / canvas.clientWidth;
  const full = fullPullPixels(canvas.clientWidth, canvas.clientHeight) * scale;
  const pull = Math.min(Math.hypot(dx, dy) * scale, full);
  // Only compress the strongest part of a pull when the short screen side runs out.
  const knee = Math.min(60, full * 0.8);
  const extra = Math.max(0, (pull - knee) / (full - knee));
  const length = pull + (MAX_PULL - full) * extra * extra;
  return { angle: Math.atan2(dy, dx), power: Math.max(0, (length - DEAD_ZONE) / (MAX_PULL - DEAD_ZONE)) };
}

export function drawPowerArrow(
  arrow: Phaser.GameObjects.Graphics,
  car: Phaser.GameObjects.Container,
  power: number,
  view: Hofkamera,
) {
  const { width, height } = view;
  const x = car.x - view.x,
    y = car.y - view.y;
  const dx = Math.cos(car.rotation),
    dy = Math.sin(car.rotation);
  // Reserve room for a full pull so charging alone never swaps the arrow's side.
  const fullTip = 65;
  const frontX = x + fullTip * dx,
    frontY = y + fullTip * dy;
  const behind = frontX < 6 || frontX > width - 6 || frontY < 6 || frontY > height - 6;
  const end = 19 + 40 * power;
  const tip = end + 6;
  const offset = behind ? -(tip + 14) : 0;
  arrow
    .setRotation(car.rotation)
    .setPosition(
      view.x + arrowOrigin(x, dx, tip, width, offset),
      view.y + arrowOrigin(y, dy, tip, height, offset),
    );
  const color = power >= 0.75 ? 0xff934e : power >= 0.4 ? 0xffdb70 : 0x9de3d5;
  arrow.clear().fillStyle(0x443832);
  arrow.fillRect(14, -2, end - 14, 5);
  arrow.fillTriangle(end - 1, -5, end + 6, 0, end - 1, 5);
  arrow.fillStyle(color).fillRect(15, -1, end - 15, 3);
  arrow.fillTriangle(end, -3, end + 4, 0, end, 3);
  arrow.fillStyle(0x443832);
  for (let mark = 0.25; mark <= power; mark += 0.25) {
    arrow.fillRect(18 + mark * 40, -2, 1, 5);
  }
}

// A diagonal beside a corner can cross one edge in either position.
function arrowOrigin(center: number, direction: number, tip: number, extent: number, offset: number) {
  const tail = 14 * direction,
    head = tip * direction;
  return Math.max(
    6 - Math.min(tail, head),
    Math.min(extent - 6 - Math.max(tail, head), center + offset * direction),
  );
}

// Chalk carom sightline: dotted aim line plus a short first-bank reflection stub.
export function drawSightline(
  line: Phaser.GameObjects.Graphics,
  car: Phaser.GameObjects.Container,
  power: number,
  objects: Fixture[],
) {
  line.clear();
  if (power <= 0.04) return;
  const dx = Math.cos(car.rotation),
    dy = Math.sin(car.rotation);
  const speed = launchSpeed(power);
  const arrowTip = 27 + 40 * power;
  const preview = Math.max(arrowTip + 24, Math.min(176, ((speed * speed) / 360) * 0.92));
  const hit = firstContact(objects, car.x, car.y, dx, dy);
  const reach = Math.min(preview, hit?.distance ?? preview);
  const tint = power >= 0.75 ? 0xff934e : power >= 0.4 ? 0xffdb70 : 0x9de3d5;
  for (let d = arrowTip + 6; d < reach - 3; d += 9) {
    const px = car.x + dx * d,
      py = car.y + dy * d;
    const alpha = Math.max(0.35, 0.9 * (1 - d / (preview + 28)));
    line.fillStyle(0x292331, alpha * 0.9).fillCircle(px, py, 2.5);
    line.fillStyle(tint, alpha).fillCircle(px, py, 1.5);
  }
  if (!hit || hit.distance > preview || !hit.bank) return;
  const hx = car.x + dx * hit.distance,
    hy = car.y + dy * hit.distance;
  line.fillStyle(0x292331, 0.95).fillCircle(hx, hy, 4.1);
  line.fillStyle(0xfff1cf, 1).fillCircle(hx, hy, 2.4);
  const dot = dx * hit.nx + dy * hit.ny;
  const rx = dx - 2 * dot * hit.nx,
    ry = dy - 2 * dot * hit.ny;
  const stub = Math.min(54, Math.max(24, (preview - hit.distance) * 0.65));
  for (let d = 8; d <= stub; d += 8.5) {
    const alpha = Math.max(0.32, 0.92 * (1 - d / (stub + 12)));
    line.fillStyle(0x292331, alpha * 0.9).fillCircle(hx + rx * d, hy + ry * d, 2.4);
    line.fillStyle(0xfff1cf, alpha).fillCircle(hx + rx * d, hy + ry * d, 1.45);
  }
}
