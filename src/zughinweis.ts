import type Phaser from "phaser";

type Pose = { x: number; y: number; rotation: number };
const INK = 0x292331;

// Clock values that hold each hint at its fullest: the ring at its widest, the cue at full pull.
export const RING_FULL = Math.PI / 2 / 0.004;
export const CUE_FULL = 0.8 * 1700;

export function drawGrabRing(g: Phaser.GameObjects.Graphics, car: Pose, clock: number) {
  const pulse = 0.5 + 0.5 * Math.sin(clock * 0.004),
    radius = 15.5 + pulse * 2.5;
  g.lineStyle(2.2, INK, 0.24 + pulse * 0.14).strokeCircle(car.x, car.y, radius);
  g.lineStyle(1.3, 0xffcf61, 0.34 + pulse * 0.22).strokeCircle(car.x, car.y, radius - 0.6);
}

// The ring turns red with a cross while letting go would cancel the flick.
export function drawCancelRing(g: Phaser.GameObjects.Graphics, car: Pose) {
  const r = 17,
    d = r * 0.45,
    rot = 0xe5483b;
  g.lineStyle(3.4, INK, 0.55).strokeCircle(car.x, car.y, r);
  g.lineStyle(2, rot, 0.95).strokeCircle(car.x, car.y, r - 0.4);
  g.lineStyle(2.6, rot, 0.95)
    .lineBetween(car.x - d, car.y - d, car.x + d, car.y + d)
    .lineBetween(car.x - d, car.y + d, car.x + d, car.y - d);
}

export function drawCue(g: Phaser.GameObjects.Graphics, car: Pose, clock: number) {
  const phase = (clock % 1700) / 1700;
  const pull = 24 + 24 * Math.sin(Math.min(1, phase * 1.25) * Math.PI * 0.5);
  const fade = phase > 0.8 ? (1 - phase) / 0.2 : 0.9;
  const bx = -Math.cos(car.rotation),
    by = -Math.sin(car.rotation);
  for (let d = 24; d <= pull; d += 6) {
    const px = car.x + bx * d,
      py = car.y + by * d;
    g.fillStyle(INK, fade * 0.8).fillCircle(px, py, 2.2);
    g.fillStyle(0xffcf61, fade).fillCircle(px, py, 1.3);
  }
  const hx = car.x + bx * (pull + 4),
    hy = car.y + by * (pull + 4);
  g.lineStyle(2, INK, fade * 0.85).strokeCircle(hx, hy, 5.2);
  g.lineStyle(1.4, 0xfff1cf, fade).strokeCircle(hx, hy, 4.2);
}
