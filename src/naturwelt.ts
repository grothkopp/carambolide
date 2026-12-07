import type { Anlauf, Punkt } from "./anfahrten";
import { einfahrtFrei, einfahrtPunkt } from "./anfahrtsbild-marken";
import { imPolygon, type Wasserlauf } from "./wasserlauf";
import { segAbstand as streckenAbstand, strecken } from "./abzweig";

type Rechteck = { x: number; y: number; w: number; h: number };
type Zufall = () => number;
type Stift = CanvasRenderingContext2D;
type Baum = { x: number; y: number; r: number; farb: number; seed: number };

const KRONEN = [
  { dunkel: "#234729", mittel: "#356937", hell: "#6ea145", spitz: "#9cc458" },
  { dunkel: "#1d3d28", mittel: "#2d5d3a", hell: "#599148", spitz: "#86b558" },
  { dunkel: "#2a4c25", mittel: "#427335", hell: "#7fb044", spitz: "#b1d15c" },
] as const;

function abstand(p: Punkt, a: Punkt, b: Punkt) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function imWeg(p: Punkt, bahn: Anlauf, height: number, gap: number) {
  if (einfahrtFrei(bahn, height) && abstand(p, bahn.punkte[0], einfahrtPunkt(bahn.punkte, 1400)) < gap)
    return true;
  // Branches count with their own half width.
  for (const s of strecken(bahn))
    if (streckenAbstand(p, s.a, s.b) < gap - bahn.breite / 2 + s.halb) return true;
  return false;
}

export function baumFrei(
  x: number,
  y: number,
  radius: number,
  info: { bahn: Anlauf; height: number; torY: number; lauf?: Wasserlauf },
  liste: { x: number; y: number; r: number }[],
) {
  const { bahn, height, torY, lauf } = info;
  if (x + radius > -4 && x - radius < 324 && y + radius > -4 && y - radius < height + 4) return false;
  if (x + radius > 312 && Math.abs(y - torY) < 38 + radius) return false;
  if (lauf && imPolygon({ x, y }, lauf.ufer)) return false;
  if (imWeg({ x, y }, bahn, height, radius + bahn.breite * 0.54)) return false;
  return liste.every((o) => Math.hypot(o.x - x, o.y - y) > (o.r + radius) * 0.62);
}

export function zeichneKrone(g: Stift, b: Baum) {
  const k = KRONEN[b.farb];
  let s = b.seed;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  g.save();
  g.fillStyle = "rgba(22, 39, 25, 0.34)";
  g.beginPath();
  g.ellipse(b.x + b.r * 0.38, b.y + b.r * 0.3, b.r * 1.06, b.r * 0.78, 0, 0, Math.PI * 2);
  g.fill();
  // Scalloped multi-lobe inked rainforest silhouette
  g.fillStyle = "#1b2e1f";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.3;
    const d = b.r * (0.46 + rand() * 0.16);
    g.beginPath();
    g.arc(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.85, b.r * 0.48, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = k.dunkel;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.35;
    g.beginPath();
    g.arc(b.x + Math.cos(a) * b.r * 0.4, b.y + Math.sin(a) * b.r * 0.34, b.r * 0.48, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = k.mittel;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.45;
    g.beginPath();
    g.arc(b.x + Math.cos(a) * b.r * 0.34, b.y + Math.sin(a) * b.r * 0.28, b.r * 0.42, 0, Math.PI * 2);
    g.fill();
  }
  // Sunlit top-left foliage clusters & subtle leaf-rib arcs
  g.fillStyle = k.hell;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(b.x - b.r * (0.1 + i * 0.1), b.y - b.r * (0.16 + (i % 2) * 0.14), b.r * 0.34, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = k.spitz;
  g.beginPath();
  g.arc(b.x - b.r * 0.28, b.y - b.r * 0.26, b.r * 0.2, 0, Math.PI * 2);
  g.fill();
  if (rand() < 0.3) {
    g.fillStyle = "#f2a649";
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(b.x + (rand() - 0.5) * b.r * 0.85, b.y + (rand() - 0.5) * b.r * 0.7, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

export function farnBueschel(g: Stift, fx: number, fy: number, z: Zufall) {
  g.fillStyle = z() < 0.5 ? "#3d6b34" : "#619442";
  for (let l = 0; l < 3; l++) {
    const ang = z() * Math.PI * 2;
    g.beginPath();
    g.ellipse(fx + Math.cos(ang) * 2.5, fy + Math.sin(ang) * 2.5, 4.2, 1.8, ang, 0, Math.PI * 2);
    g.fill();
  }
}

function pfadFarn(g: Stift, punkte: Punkt[], breite: number, z: Zufall) {
  for (let i = 1; i < punkte.length; i++) {
    const a = punkte[i - 1],
      b = punkte[i];
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len,
      ny = dx / len;
    for (let d = 10; d < len - 10; d += 18) {
      if (z() > 0.62) continue;
      const side = z() < 0.5 ? -1 : 1;
      const spread = breite * 0.31 + z() * 4;
      farnBueschel(
        g,
        a.x + (dx * d) / len + nx * side * spread,
        a.y + (dy * d) / len + ny * side * spread,
        z,
      );
    }
  }
}

export function dschungelWelt(
  g: Stift,
  r: Rechteck,
  info: { bahn: Anlauf; height: number; torY: number; lauf?: Wasserlauf },
  z: Zufall,
) {
  pfadFarn(g, info.bahn.punkte, info.bahn.breite, z);
  const baeume: Baum[] = [];
  const tryTree = (x: number, y: number, rad: number) => {
    if (x - rad < r.x || x + rad > r.x + r.w || y - rad < r.y || y + rad > r.y + r.h) return;
    if (baumFrei(x, y, rad, info, baeume))
      baeume.push({ x, y, r: rad, farb: Math.floor(z() * KRONEN.length), seed: Math.floor(z() * 1e9) });
  };
  // Dense towering rainforest canopy wall across the northern backdrop
  for (let x = r.x + 26; x < r.x + r.w - 26; x += 34) {
    tryTree(x + (z() - 0.5) * 14, -36 - z() * 52, 24 + z() * 20);
    tryTree(x + (z() - 0.5) * 18, -94 - z() * 44, 28 + z() * 20);
  }
  // Lush jungle tree groves filling the entire outskirts
  for (let i = 0; i < (r.w * r.h) / 1450; i++) {
    tryTree(r.x + 22 + z() * (r.w - 44), r.y + 22 + z() * (r.h - 44), 14 + z() * 24);
  }
  baeume.sort((a, b) => a.y - b.y);
  for (const b of baeume) zeichneKrone(g, b);
  // For the rendered picture's workshop, which plants them (`werkstatt/nachtrender/export.mjs`).
  return baeume;
}

export function eisGrat(g: Stift, x: number, y: number, w: number, h: number) {
  g.save();
  g.fillStyle = "rgba(62, 102, 128, 0.22)";
  g.beginPath();
  g.moveTo(x - w, y + 6);
  g.lineTo(x + w + 12, y + 6);
  g.lineTo(x + w * 0.78, y + h * 0.72);
  g.lineTo(x - w * 0.62, y + h * 0.58);
  g.closePath();
  g.fill();
  g.fillStyle = "#7fb2c7";
  g.strokeStyle = "#355a73";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(x - w, y + 5);
  g.lineTo(x - w * 0.65, y - h * 0.55);
  g.lineTo(x - w * 0.15, y - h);
  g.lineTo(x + w * 0.45, y - h * 0.78);
  g.lineTo(x + w, y - h * 0.15);
  g.lineTo(x + w * 0.88, y + 5);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = "#c8e8f0";
  g.beginPath();
  g.moveTo(x - w * 0.65, y - h * 0.55);
  g.lineTo(x - w * 0.15, y - h + 1);
  g.lineTo(x + w * 0.45, y - h * 0.78);
  g.lineTo(x + w * 0.15, y - h * 0.18);
  g.lineTo(x - w * 0.55, y - h * 0.1);
  g.closePath();
  g.fill();
  g.fillStyle = "#f2fbfc";
  g.beginPath();
  g.moveTo(x - w * 0.6, y - h * 0.52);
  g.lineTo(x - w * 0.15, y - h + 1);
  g.lineTo(x + w * 0.1, y - h * 0.48);
  g.closePath();
  g.fill();
  g.restore();
}

// The ridge is wide and flat: its whole foot and its peak stay off the road and the water.
function gratFrei(
  x: number,
  y: number,
  w: number,
  h: number,
  info: { bahn: Anlauf; height: number; lauf?: Wasserlauf },
) {
  for (let dx = -w; dx <= w; dx += w / 4)
    for (const p of [
      { x: x + dx, y: y + 6 },
      { x: x + dx, y: y - h },
    ])
      if (
        imWeg(p, info.bahn, info.height, info.bahn.breite * 0.54 + 6) ||
        (info.lauf && imPolygon(p, info.lauf.ufer))
      )
        return false;
  return true;
}

export function eisWelt(
  g: Stift,
  r: Rechteck,
  info: { bahn: Anlauf; height: number; torY: number; lauf?: Wasserlauf },
  z: Zufall,
) {
  // The ridges drawn, for the rendered picture to stand them in the same places (`werkstatt/nachtrender`).
  const grate: { x: number; y: number; w: number; h: number }[] = [];
  for (let x = r.x + 36; x < r.x + r.w - 36; x += 64) {
    const y = -48 - z() * 54;
    if (info.lauf && imPolygon({ x, y }, info.lauf.ufer)) continue;
    const w = 26 + z() * 26,
      h = 14 + z() * 14;
    if (!gratFrei(x, y, w, h, info)) continue;
    eisGrat(g, x, y, w, h);
    grate.push({ x, y, w, h });
  }
  for (const [bx, by] of [
    [32, -8],
    [288, -8],
  ]) {
    const glow = g.createRadialGradient(bx, by, 1, bx, by, 26);
    glow.addColorStop(0, "rgba(255, 198, 102, 0.35)");
    glow.addColorStop(1, "rgba(255, 198, 102, 0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(bx, by, 26, 0, Math.PI * 2);
    g.fill();
  }
  return grate;
}
