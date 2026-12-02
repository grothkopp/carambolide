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
  ctx.fillStyle = "#b8b0a8";
  ctx.fillRect(x - 18, y1, 36, y2 - y1);
  ctx.fillStyle = "#524c5b";
  ctx.fillRect(x - 15.5, y1, 31, y2 - y1);
  ctx.fillStyle = "rgba(255, 207, 97, 0.72)";
  ctx.fillRect(x - 15.5, y1, 1.3, y2 - y1);
  ctx.fillRect(x + 14.2, y1, 1.3, y2 - y1);
  ctx.fillStyle = "rgba(232, 224, 210, 0.78)";
  for (let y = Math.floor(y1 / 18) * 18; y < y2; y += 18) {
    if (y > base - 32 && y < base + 26) continue;
    ctx.fillRect(x - 0.8, y, 1.6, 8);
  }
  ctx.fillStyle = "rgba(255, 241, 207, 0.88)";
  for (let y = base - 22; y <= base + 22; y += 9) ctx.fillRect(x - 11, y, 22, 4);
}

function drawRailCanvas(ctx: CanvasRenderingContext2D, x: number, y1: number, y2: number) {
  ctx.fillStyle = "#6c5f5d";
  ctx.fillRect(x - 16.5, y1, 33, y2 - y1);
  ctx.fillStyle = "#5d5150";
  ctx.fillRect(x - 15, y1, 30, y2 - y1);
  ctx.fillStyle = "#4a3933";
  for (let y = Math.floor(y1 / 7) * 7; y < y2; y += 7) ctx.fillRect(x - 12, y, 24, 2.5);
  ctx.fillStyle = "#d4d6d2";
  ctx.fillRect(x - 8, y1, 2, y2 - y1);
  ctx.fillRect(x + 6, y1, 2, y2 - y1);
  ctx.fillStyle = "rgba(41, 35, 49, 0.45)";
  ctx.fillRect(x - 6, y1, 1, y2 - y1);
  ctx.fillRect(x + 8, y1, 1, y2 - y1);
}

function drawDepotCanvas(ctx: CanvasRenderingContext2D, base: number, x1: number, x2: number) {
  for (const ry of [base - 42, base + 24]) {
    ctx.fillStyle = "rgba(92, 81, 80, 0.48)";
    ctx.fillRect(x1, ry - 10, x2 - x1, 20);
    ctx.fillStyle = "#4d3e39";
    for (let x = Math.floor(x1 / 10) * 10; x < x2; x += 10) ctx.fillRect(x, ry - 9, 3, 18);
    ctx.fillStyle = "#c8c7c2";
    ctx.fillRect(x1, ry - 6, x2 - x1, 1.8);
    ctx.fillRect(x1, ry + 5, x2 - x1, 1.8);
    ctx.fillStyle = "rgba(41, 35, 49, 0.55)";
    ctx.fillRect(x1, ry - 4.2, x2 - x1, 1);
    ctx.fillRect(x1, ry + 6.8, x2 - x1, 1);
  }
  ctx.fillStyle = "rgba(255, 207, 97, 0.85)";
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
  ctx.fillStyle = "rgba(41, 35, 49, 0.16)";
  ctx.fillRect(left, y1, 12, y2 - y1);
  ctx.fillRect(right, y1, 12, y2 - y1);
  ctx.fillStyle = "rgba(41, 35, 49, 0.08)";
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
    g.fillStyle(0xb8b0a8).fillRect(korridor.x - 18, -SPAN, 36, SPAN * 2);
    g.fillStyle(0x524c5b).fillRect(korridor.x - 15.5, -SPAN, 31, SPAN * 2);
    g.fillStyle(0xffcf61, 0.72).fillRect(korridor.x - 15.5, -SPAN, 1.3, SPAN * 2);
    g.fillRect(korridor.x + 14.2, -SPAN, 1.3, SPAN * 2);
    g.fillStyle(0xe8e0d2, 0.78);
    for (let y = -SPAN; y < SPAN; y += 18) g.fillRect(korridor.x - 0.8, y, 1.6, 8);
  } else if (korridor.typ === "zug") {
    g.fillStyle(0x6c5f5d).fillRect(korridor.x - 16.5, -SPAN, 33, SPAN * 2);
    g.fillStyle(0x5d5150).fillRect(korridor.x - 15, -SPAN, 30, SPAN * 2);
    g.fillStyle(0x4a3933);
    for (let y = -SPAN; y < SPAN; y += 7) g.fillRect(korridor.x - 12, y, 24, 2.5);
    g.fillStyle(0xd4d6d2).fillRect(korridor.x - 8, -SPAN, 2, SPAN * 2);
    g.fillRect(korridor.x + 6, -SPAN, 2, SPAN * 2);
  } else if (korridor.typ === "depot") {
    for (const ry of [korridor.base - 42, korridor.base + 24]) {
      g.fillStyle(0x5c5150, 0.48).fillRect(-SPAN, ry - 10, SPAN * 2 + 400, 20);
      g.fillStyle(0x4d3e39);
      for (let x = -SPAN; x < SPAN + 400; x += 10) g.fillRect(x, ry - 9, 3, 18);
      g.fillStyle(0xc8c7c2).fillRect(-SPAN, ry - 6, SPAN * 2 + 400, 1.8);
      g.fillRect(-SPAN, ry + 5, SPAN * 2 + 400, 1.8);
    }
  } else {
    const left = korridor.x - korridor.w - 34;
    const right = korridor.x + korridor.w + 22;
    g.fillStyle(0x292331, 0.16).fillRect(left, -SPAN, 12, SPAN * 2);
    g.fillRect(right, -SPAN, 12, SPAN * 2);
    g.fillStyle(0x292331, 0.08);
    for (let y = -SPAN; y < SPAN; y += 28) g.fillRect(left + 12, y, right - left - 12, 4);
  }
  return g;
}
