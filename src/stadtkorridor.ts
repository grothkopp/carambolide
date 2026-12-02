import type Phaser from "phaser";
import type { Course } from "./hofplan";

export type Korridor =
  | {
      readonly typ: "verkehr" | "depot" | "zug" | "baugrube";
      readonly x: number;
      readonly base: number;
      readonly w: number;
      readonly h: number;
    }
  | undefined;

type Rechteck = { x: number; y: number; w: number; h: number };

const SPAN = 1800;

export function korridorFuer(course: Course, height: number): Korridor {
  const base = height * 0.6;
  if ("verkehr" in course) return { typ: "verkehr", x: course.verkehr[0], base, w: 16, h: 0 };
  if ("depot" in course) return { typ: "depot", x: 0, base, w: 0, h: 12 };
  if ("zug" in course) return { typ: "zug", x: 157, base, w: 17, h: 0 };
  if ("baugrube" in course) {
    return { typ: "baugrube", x: course.baugrube[0], base, w: course.baugrube[2], h: course.baugrube[3] };
  }
  return undefined;
}

export function blockiertKorridor(korridor: Korridor, x: number, y: number, radius: number) {
  if (!korridor) return false;
  if (korridor.typ === "verkehr" || korridor.typ === "zug")
    return Math.abs(x - korridor.x) < korridor.w + radius + 6;
  if (korridor.typ === "depot") {
    return (
      Math.abs(y - (korridor.base - 42)) < 14 + radius || Math.abs(y - (korridor.base + 24)) < 14 + radius
    );
  }
  return (
    Math.abs(x - (korridor.x - korridor.w - 28)) < 12 + radius ||
    Math.abs(x - (korridor.x + korridor.w + 28)) < 12 + radius
  );
}

export function kreuztWand(korridor: Korridor, x: number, y: number) {
  if (!korridor) return false;
  if (korridor.typ === "verkehr" || korridor.typ === "zug") return Math.abs(x - korridor.x) < korridor.w + 2;
  if (korridor.typ === "depot") {
    return Math.abs(y - (korridor.base - 42)) < 11 || Math.abs(y - (korridor.base + 24)) < 11;
  }
  return false;
}

function drawStreetCanvas(ctx: CanvasRenderingContext2D, x: number, base: number, y1: number, y2: number) {
  ctx.fillStyle = "#4b536b";
  ctx.fillRect(x - 18, y1, 36, y2 - y1);
  ctx.fillStyle = "#161926";
  ctx.fillRect(x - 15.5, y1, 31, y2 - y1);
  ctx.fillStyle = "rgba(255, 207, 97, 0.78)";
  ctx.fillRect(x - 15.5, y1, 1.3, y2 - y1);
  ctx.fillRect(x + 14.2, y1, 1.3, y2 - y1);
  ctx.fillStyle = "rgba(245, 224, 152, 0.8)";
  for (let y = Math.floor(y1 / 18) * 18; y < y2; y += 18) {
    if (y > base - 32 && y < base + 26) continue;
    ctx.fillRect(x - 0.8, y, 1.6, 8);
  }
  ctx.fillStyle = "rgba(255, 245, 218, 0.92)";
  for (let y = base - 22; y <= base + 22; y += 9) ctx.fillRect(x - 11, y, 22, 4);
}

function drawRailCanvas(ctx: CanvasRenderingContext2D, x: number, y1: number, y2: number) {
  ctx.fillStyle = "#2d3042";
  ctx.fillRect(x - 16.5, y1, 33, y2 - y1);
  ctx.fillStyle = "#222433";
  ctx.fillRect(x - 15, y1, 30, y2 - y1);
  ctx.fillStyle = "#161724";
  for (let y = Math.floor(y1 / 7) * 7; y < y2; y += 7) ctx.fillRect(x - 12, y, 24, 2.5);
  ctx.fillStyle = "#9cb0c7";
  ctx.fillRect(x - 8, y1, 2, y2 - y1);
  ctx.fillRect(x + 6, y1, 2, y2 - y1);
  ctx.fillStyle = "rgba(10, 12, 22, 0.65)";
  ctx.fillRect(x - 6, y1, 1, y2 - y1);
  ctx.fillRect(x + 8, y1, 1, y2 - y1);
}

function drawDepotCanvas(ctx: CanvasRenderingContext2D, base: number, x1: number, x2: number) {
  for (const ry of [base - 42, base + 24]) {
    ctx.fillStyle = "rgba(22, 24, 38, 0.65)";
    ctx.fillRect(x1, ry - 10, x2 - x1, 20);
    ctx.fillStyle = "#181a28";
    for (let x = Math.floor(x1 / 10) * 10; x < x2; x += 10) ctx.fillRect(x, ry - 9, 3, 18);
    ctx.fillStyle = "#96aac2";
    ctx.fillRect(x1, ry - 6, x2 - x1, 1.8);
    ctx.fillRect(x1, ry + 5, x2 - x1, 1.8);
    ctx.fillStyle = "rgba(10, 12, 22, 0.7)";
    ctx.fillRect(x1, ry - 4.2, x2 - x1, 1);
    ctx.fillRect(x1, ry + 6.8, x2 - x1, 1);
  }
  ctx.fillStyle = "rgba(255, 207, 97, 0.92)";
  for (const gx of [96, 218]) ctx.fillRect(gx - 2, base - 60, 4, 10);
}

function drawViaductCanvas(
  ctx: CanvasRenderingContext2D,
  korridor: NonNullable<Korridor>,
  y1: number,
  y2: number,
) {
  const left = korridor.x - korridor.w - 34;
  const right = korridor.x + korridor.w + 22;
  ctx.fillStyle = "rgba(10, 11, 20, 0.36)";
  ctx.fillRect(left, y1, 12, y2 - y1);
  ctx.fillRect(right, y1, 12, y2 - y1);
  ctx.fillStyle = "rgba(10, 11, 20, 0.2)";
  for (let y = Math.floor(y1 / 28) * 28; y < y2; y += 28) ctx.fillRect(left + 12, y, right - left - 12, 4);
}

export function bodenKorridor(ctx: CanvasRenderingContext2D, korridor: Korridor, r: Rechteck) {
  if (!korridor) return;
  if (korridor.typ === "verkehr") drawStreetCanvas(ctx, korridor.x, korridor.base, r.y - 40, r.y + r.h + 40);
  else if (korridor.typ === "zug") drawRailCanvas(ctx, korridor.x, r.y - 40, r.y + r.h + 40);
  else if (korridor.typ === "depot") drawDepotCanvas(ctx, korridor.base, r.x - 40, r.x + r.w + 40);
  else drawViaductCanvas(ctx, korridor, r.y - 40, r.y + r.h + 40);
}

export function fernKorridor(scene: Phaser.Scene, korridor: Korridor) {
  if (!korridor) return;
  const g = scene.add.graphics().setDepth(-2.55).setName("stadt-fernkorridor");
  if (korridor.typ === "verkehr") {
    g.fillStyle(0x4b536b).fillRect(korridor.x - 18, -SPAN, 36, SPAN * 2);
    g.fillStyle(0x161926).fillRect(korridor.x - 15.5, -SPAN, 31, SPAN * 2);
    g.fillStyle(0xffcf61, 0.78).fillRect(korridor.x - 15.5, -SPAN, 1.3, SPAN * 2);
    g.fillRect(korridor.x + 14.2, -SPAN, 1.3, SPAN * 2);
    g.fillStyle(0xf5e098, 0.8);
    for (let y = -SPAN; y < SPAN; y += 18) g.fillRect(korridor.x - 0.8, y, 1.6, 8);
  } else if (korridor.typ === "zug") {
    g.fillStyle(0x2d3042).fillRect(korridor.x - 16.5, -SPAN, 33, SPAN * 2);
    g.fillStyle(0x222433).fillRect(korridor.x - 15, -SPAN, 30, SPAN * 2);
    g.fillStyle(0x161724);
    for (let y = -SPAN; y < SPAN; y += 7) g.fillRect(korridor.x - 12, y, 24, 2.5);
    g.fillStyle(0x9cb0c7).fillRect(korridor.x - 8, -SPAN, 2, SPAN * 2);
    g.fillRect(korridor.x + 6, -SPAN, 2, SPAN * 2);
  } else if (korridor.typ === "depot") {
    for (const ry of [korridor.base - 42, korridor.base + 24]) {
      g.fillStyle(0x161826, 0.65).fillRect(-SPAN, ry - 10, SPAN * 2 + 400, 20);
      g.fillStyle(0x181a28);
      for (let x = -SPAN; x < SPAN + 400; x += 10) g.fillRect(x, ry - 9, 3, 18);
      g.fillStyle(0x96aac2).fillRect(-SPAN, ry - 6, SPAN * 2 + 400, 1.8);
      g.fillRect(-SPAN, ry + 5, SPAN * 2 + 400, 1.8);
    }
  } else {
    const left = korridor.x - korridor.w - 34;
    const right = korridor.x + korridor.w + 22;
    g.fillStyle(0x0a0b14, 0.36).fillRect(left, -SPAN, 12, SPAN * 2);
    g.fillRect(right, -SPAN, 12, SPAN * 2);
    g.fillStyle(0x0a0b14, 0.2);
    for (let y = -SPAN; y < SPAN; y += 28) g.fillRect(left + 12, y, right - left - 12, 4);
  }
  return g;
}

export function startTor(
  g: CanvasRenderingContext2D,
  von: { x: number; y: number },
  bis: { x: number; y: number },
) {
  const dx = bis.x - von.x,
    dy = bis.y - von.y,
    l = Math.hypot(dx, dy);
  if (!l) return;
  g.save();
  g.translate(von.x, von.y);
  g.rotate(Math.atan2(dy, dx));
  g.strokeStyle = "rgba(41,35,49,0.28)";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, 1.8);
  g.lineTo(l, 1.8);
  g.stroke();
  g.fillStyle = "#513e37";
  g.fillRect(0, -2, l, 4);
  g.fillStyle = "#95774e";
  g.fillRect(0, -4.4, l, 3.8);
  g.fillStyle = "#d0b27a";
  g.fillRect(0, -4.6, l, 1);
  g.fillStyle = "#39464a";
  for (let u = 2; u < l - 4; u += 7) {
    g.beginPath();
    g.moveTo(u, -4);
    g.lineTo(u + 3, -4);
    g.lineTo(u + 5, -0.8);
    g.lineTo(u + 2, -0.8);
    g.closePath();
    g.fill();
  }
  for (const px of [0, l]) {
    g.fillStyle = "#403b35";
    g.fillRect(px - 2.6, -2.5, 5.2, 5);
    g.fillStyle = "#536060";
    g.fillRect(px - 2.2, -6.8, 4.4, 5.5);
    g.fillStyle = "#b7b9a2";
    g.fillRect(px - 2.2, -7.8, 4.4, 1.8);
  }
  g.restore();
}
