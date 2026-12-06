import type { Anlauf, Punkt } from "./anfahrten";
import { einfahrtFrei, einfahrtPunkt } from "./anfahrtsbild-marken";
import { blockiertKorridor, type Korridor } from "./stadtkorridor";
import { dachaufbau, gehweg, ladenfront, lichtfleck, parker, type Haus } from "./stadtlicht";
import { segAbstand as streckenAbstand, strecken } from "./abzweig";

type Rechteck = { x: number; y: number; w: number; h: number };
type Zufall = () => number;
type Stift = CanvasRenderingContext2D;

const STILE = [
  { wand: "#24293d", seite: "#1b1f30", dach: "#323850", rand: "#485170" },
  { wand: "#332a3e", seite: "#251f30", dach: "#42374f", rand: "#5d4e6e" },
  { wand: "#203140", seite: "#172430", dach: "#2c4154", rand: "#425f78" },
  { wand: "#373242", seite: "#282433", dach: "#484257", rand: "#635c75" },
] as const;

function abstand(p: Punkt, a: Punkt, b: Punkt) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function trifftWeg(p: Punkt, bahn: Anlauf, height: number, reach: number) {
  if (einfahrtFrei(bahn, height) && abstand(p, bahn.punkte[0], einfahrtPunkt(bahn.punkte, 1400)) < reach)
    return true;
  // Branches count with their own half width.
  for (const s of strecken(bahn))
    if (streckenAbstand(p, s.a, s.b) < reach - bahn.breite / 2 + s.halb) return true;
  return false;
}

function bauFrei(
  h: Haus,
  info: { bahn: Anlauf; height: number; torY: number; korridor?: Korridor },
  liste: Haus[],
) {
  const padX = h.w / 2 + 8,
    padY = h.d / 2 + 8,
    roofTop = h.y - h.d / 2 - h.h;
  const { bahn, height, torY, korridor } = info;
  if (h.x + padX > -8 && h.x - padX < 328 && h.y + padY > -8 && roofTop < height + 8) return false;
  if (h.x + padX > 314 && h.y + padY > torY - 44 && roofTop < torY + 44) return false;
  if (blockiertKorridor(korridor, h.x, h.y, Math.max(padX, padY))) return false;
  if (trifftWeg({ x: h.x, y: h.y }, bahn, height, Math.hypot(padX, padY) + bahn.breite * 0.56)) return false;
  return liste.every(
    (o) => Math.abs(o.x - h.x) > (o.w + h.w) * 0.54 || Math.abs(o.y - h.y) > (o.d + h.d) * 0.54,
  );
}

function zeichneFenster(g: Stift, b: Haus, topY: number) {
  const cols = Math.max(2, Math.floor((b.w - 10) / 9));
  const rows = Math.max(2, Math.floor((b.h - 10) / 9));
  const stepX = (b.w - 10) / cols;
  const stepY = (b.h - 10) / rows;
  let k = b.seed;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      k = (Math.imul(k, 1664525) + 1013904223) >>> 0;
      const roll = (k >>> 24) / 255;
      const fx = b.x - b.w / 2 + 6 + c * stepX;
      const fy = topY + 6 + r * stepY;
      g.fillStyle = roll < 0.42 ? "#141724" : roll < 0.78 ? "#ffd166" : roll < 0.9 ? "#ffeaad" : "#8fd0de";
      g.fillRect(fx, fy, 4.5, 5.2);
    }
  }
}

export function zeichneHaus(g: Stift, b: Haus) {
  const s = STILE[b.stil];
  const left = b.x - b.w / 2,
    front = b.y + b.d / 2;
  const roofY = b.y - b.d / 2 - b.h;
  const faceTop = front - b.h;
  g.save();
  // Cast night shadow to bottom-right
  g.fillStyle = "rgba(10, 11, 20, 0.42)";
  g.beginPath();
  g.moveTo(left + b.w, front);
  g.lineTo(left + b.w + b.h * 0.55, front - b.h * 0.12);
  g.lineTo(left + b.w + b.h * 0.55, b.y - b.d / 2 - b.h * 0.12);
  g.lineTo(left + b.w, b.y - b.d / 2);
  g.closePath();
  g.fill();
  g.fillRect(left + 6, front, b.w + b.h * 0.3, 10);
  // Front facade
  g.fillStyle = "#121421";
  g.fillRect(left - 1.5, roofY - 1.5, b.w + 3, b.d + b.h + 3);
  g.fillStyle = s.wand;
  g.fillRect(left, faceTop, b.w, b.h);
  g.fillStyle = s.seite;
  g.fillRect(left + b.w - 6, faceTop, 6, b.h);
  zeichneFenster(g, b, faceTop);
  // Roof with parapet & rooftop equipment
  g.fillStyle = s.dach;
  g.fillRect(left, roofY, b.w, b.d);
  g.strokeStyle = s.rand;
  g.lineWidth = 1.6;
  g.strokeRect(left + 1.5, roofY + 1.5, b.w - 3, b.d - 3);
  g.fillStyle = s.seite;
  g.fillRect(left + 7, roofY + 6, Math.min(18, b.w * 0.3), Math.min(12, b.d * 0.35));
  if (b.h > 48) {
    g.fillStyle = "#ff5a4d";
    g.beginPath();
    g.arc(left + b.w - 6, roofY + 6, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function laterne(g: Stift, x: number, y: number) {
  const grad = g.createRadialGradient(x, y, 2, x, y, 44);
  grad.addColorStop(0, "rgba(255, 212, 118, 0.34)");
  grad.addColorStop(0.5, "rgba(255, 194, 92, 0.12)");
  grad.addColorStop(1, "rgba(255, 194, 92, 0)");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, 44, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#161826";
  g.fillRect(x - 1.4, y - 14, 2.8, 14);
  g.fillStyle = "#fff1bd";
  g.beginPath();
  g.arc(x, y - 14, 2.4, 0, Math.PI * 2);
  g.fill();
}

// Where the street lamps stand: one beside the middle of each leg, on alternating sides, and four at the yard.
export function laternenOrte(info: { bahn: Anlauf; height: number; korridor?: Korridor }) {
  const { bahn } = info,
    orte: { x: number; y: number }[] = [];
  for (let i = 0; i < bahn.punkte.length - 1; i++) {
    const a = bahn.punkte[i],
      b = bahn.punkte[i + 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const side = i % 2 === 0 ? 1 : -1;
    const lx = (a.x + b.x) / 2 - Math.sin(ang) * side * (bahn.breite * 0.62 + 8);
    const ly = (a.y + b.y) / 2 + Math.cos(ang) * side * (bahn.breite * 0.62 + 8);
    if (!trifftWeg({ x: lx, y: ly }, bahn, info.height, bahn.breite * 0.54)) orte.push({ x: lx, y: ly });
  }
  for (const [lx, ly] of [
    [54, -10],
    [264, -10],
    [76, info.height + 10],
    [250, info.height + 10],
  ]) {
    if (
      !blockiertKorridor(info.korridor, lx, ly, 8) &&
      !trifftWeg({ x: lx, y: ly }, bahn, info.height, bahn.breite * 0.56)
    )
      orte.push({ x: lx, y: ly });
  }
  return orte;
}

type Stadtinfo = { bahn: Anlauf; height: number; torY: number; korridor?: Korridor };

// The city's blocks around a course, far to near. The rendered study (`werkstatt/nachtrender`) builds the same ones.
export function stadtBauten(r: Rechteck, info: Stadtinfo, z: Zufall) {
  const bauten: Haus[] = [];
  const tryPlace = (x: number, y: number, w: number, d: number, h: number) => {
    const haus: Haus = { x, y, w, d, h, stil: Math.floor(z() * STILE.length), seed: Math.floor(z() * 1e9) };
    if (
      x - w / 2 < r.x + 4 ||
      x + w / 2 > r.x + r.w - 4 ||
      y - d / 2 - h < r.y + 4 ||
      y + d / 2 > r.y + r.h - 4
    )
      return;
    if (bauFrei(haus, info, bauten)) bauten.push(haus);
  };
  for (let x = r.x + 44; x < r.x + r.w - 44; x += 68) {
    tryPlace(x + (z() - 0.5) * 18, -56 - z() * 42, 46 + z() * 34, 34 + z() * 20, 44 + z() * 36);
  }
  for (let i = 0; i < (r.w * r.h) / 5200; i++) {
    tryPlace(
      r.x + 36 + z() * (r.w - 72),
      r.y + 72 + z() * (r.h - 108),
      38 + z() * 38,
      28 + z() * 24,
      26 + z() * 44,
    );
  }
  return bauten.sort((a, b) => a.y + a.d / 2 - (b.y + b.d / 2));
}

export function stadtWelt(g: Stift, r: Rechteck, info: Stadtinfo, z: Zufall) {
  const bauten = stadtBauten(r, info, z);
  for (const b of bauten) gehweg(g, b);
  for (const b of bauten) lichtfleck(g, b);
  for (const b of bauten) {
    zeichneHaus(g, b);
    dachaufbau(g, b);
    ladenfront(g, b);
    parker(g, b);
  }
  for (const l of laternenOrte(info)) laterne(g, l.x, l.y);
}
