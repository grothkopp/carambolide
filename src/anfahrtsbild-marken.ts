import type Phaser from "phaser";
import type { Anlauf, Punkt } from "./anfahrten";

type Biom = Anlauf["biom"];
type Zufall = () => number;
type Stift = CanvasRenderingContext2D;

const hex = (c: string) => parseInt(c.slice(1), 16);

export function einfahrtPunkt(punkte: Punkt[], dist: number): Punkt {
  const [a, b] = punkte;
  const dx = a.x - b.x,
    dy = a.y - b.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: a.x + (dx / len) * dist, y: a.y + (dy / len) * dist };
}

export function segAbstand(p: Punkt, a: Punkt, b: Punkt) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

export function einfahrtFrei(bahn: Anlauf, height: number) {
  const [a, b] = bahn.punkte;
  const dx = a.x - b.x,
    dy = a.y - b.y;
  const len = Math.hypot(dx, dy) || 1;
  for (let d = 44; d <= 900; d += 32) {
    const p = { x: a.x + (dx / len) * d, y: a.y + (dy / len) * d };
    if (p.x > -34 && p.x < 354 && p.y > -34 && p.y < height + 34) return false;
    for (let i = 2; i < bahn.punkte.length; i++) {
      if (segAbstand(p, bahn.punkte[i - 1], bahn.punkte[i]) < bahn.breite * 0.9) return false;
    }
  }
  return true;
}

type FarStyle = { breite: number; f: readonly string[]; dashes: boolean; grund: string };

function drawFarSegment(g: Phaser.GameObjects.Graphics, a: Punkt, b: Punkt, style: FarStyle) {
  const { breite, f, dashes, grund } = style;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len,
    ny = dx / len;
  for (const [w, farbe, alpha] of [
    [breite + 14, f[0], 0.33],
    [breite + 8, f[0], 0.65],
    [breite, f[1], 1],
    [breite + 3, grund, dashes ? 0.12 : 0.2],
  ] as const) {
    g.lineStyle(w, hex(farbe), alpha).lineBetween(a.x, a.y, b.x, b.y);
  }
  for (const seite of [-7, 7]) {
    const ox = nx * seite,
      oy = ny * seite;
    g.lineStyle(2.8, hex(f[2]), dashes ? 0.16 : 0.25).lineBetween(a.x + ox, a.y + oy, b.x + ox, b.y + oy);
    if (!dashes) g.lineStyle(0.55, hex(f[3]), 0.8).lineBetween(a.x + ox, a.y + oy, b.x + ox, b.y + oy);
  }
  if (!dashes) return;
  const step = 17;
  g.lineStyle(0.95, hex(f[3]), 0.78);
  for (let d = 6; d < len - 6; d += step) {
    const t0 = d / len,
      t1 = Math.min(len, d + 5.5) / len;
    g.lineBetween(a.x + dx * t0, a.y + dy * t0, a.x + dx * t1, a.y + dy * t1);
  }
}

export function fernStrasse(scene: Phaser.Scene, bahn: Anlauf, park: Punkt, height: number, style: FarStyle) {
  const g = scene.add.graphics().setDepth(-2.61).setName("anlauf-fernstrasse");
  drawFarSegment(g, park, { x: park.x + 2200, y: park.y }, style);
  if (einfahrtFrei(bahn, height)) drawFarSegment(g, bahn.punkte[0], einfahrtPunkt(bahn.punkte, 1800), style);
  return g;
}

function stadtBoden(g: Stift, feld: number, linie: string) {
  g.strokeStyle = linie;
  g.lineWidth = 0.85;
  for (let i = 0; i < feld; i += 16) {
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(feld, i);
    g.stroke();
  }
  for (let i = 0; i < feld; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, feld);
    g.stroke();
  }
  g.fillStyle = "rgba(15, 17, 27, 0.55)";
  for (const [mx, my] of [
    [48, 80],
    [176, 208],
  ]) {
    g.beginPath();
    g.arc(mx, my, 4.5, 0, Math.PI * 2);
    g.fill();
  }
}

function dschungelBoden(g: Stift, feld: number, z: Zufall) {
  g.fillStyle = "rgba(164, 204, 88, 0.13)";
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.ellipse(z() * feld, z() * feld, 11 + z() * 14, 7 + z() * 10, z() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 36; i++) {
    const cx = z() * feld,
      cy = z() * feld,
      base = z() * Math.PI * 2;
    g.fillStyle = i % 3 === 0 ? "#2e542a" : "#3f6e36";
    for (let l = 0; l < 5; l++) {
      const a = base + l * 1.22 + (z() - 0.5) * 0.35;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * 3.8, cy + Math.sin(a) * 3.1, 4.4, 1.35, a, 0, Math.PI * 2);
      g.fill();
    }
    if (i % 8 === 0) {
      g.fillStyle = "#f2b84b";
      g.beginPath();
      g.arc(cx, cy, 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }
}

export function bodenSpuren(g: Stift, biom: Biom, feld: number, z: Zufall, linie: string) {
  if (biom === "stadt") return stadtBoden(g, feld, linie);
  if (biom === "dschungel") return dschungelBoden(g, feld, z);
  g.strokeStyle = biom === "eis" ? "rgba(96, 148, 174, 0.42)" : "rgba(150, 96, 62, 0.22)";
  g.lineWidth = biom === "eis" ? 0.9 : 0.7;
  for (let i = 0; i < 18; i++) {
    const cx = z() * feld,
      cy = z() * feld,
      a = biom === "eis" ? -0.25 + z() * 0.5 : z() * Math.PI;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 10);
    g.lineTo(cx + Math.cos(a + 0.45) * 28, cy + Math.sin(a + 0.45) * 16);
    g.stroke();
  }
}

export function startMarke(g: Stift, bahn: Anlauf) {
  const [tee, next] = bahn.punkte;
  const teeAngle = Math.atan2(next.y - tee.y, next.x - tee.x);
  g.save();
  g.translate(tee.x, tee.y);
  g.rotate(teeAngle);
  g.fillStyle = "rgba(41, 35, 49, 0.55)";
  g.fillRect(-15, -13, 4, 26);
  g.fillStyle = "#ffdf78";
  g.fillRect(-14, -12, 2.2, 24);
  for (const sy of [-12, 10]) {
    g.fillStyle = "#292331";
    g.fillRect(-15, sy - 1, 9, 4);
    g.fillStyle = "#fff1cf";
    g.fillRect(-14, sy, 7, 2);
  }
  g.restore();
}

export function parkFeld(g: Stift, x: number, y: number, biom: Biom) {
  g.save();
  g.translate(x, y);
  g.fillStyle = biom === "eis" ? "rgba(41, 35, 49, 0.24)" : "rgba(41, 35, 49, 0.14)";
  g.beginPath();
  g.roundRect(-23, -15, 46, 30, 3);
  g.fill();
  for (const [fill, pad] of [
    ["#292331", 1.2],
    ["#ffe066", 0],
  ] as const) {
    g.fillStyle = fill;
    for (const a of [-1, 1])
      for (const s of [-1, 1]) {
        g.fillRect(a * 21 - (a > 0 ? 8 : 0) - pad, s * 13 - pad, 10 + 2 * pad, 2 + 2 * pad);
        g.fillRect(a * 21 - pad, s * 13 - (s > 0 ? 5 : 0) - pad, 2 + 2 * pad, 7 + 2 * pad);
      }
    g.fillRect(-3 - pad, -5 - pad, 2 + 2 * pad, 11 + 2 * pad);
    g.fillRect(-1 - pad, -5 - pad, 5 + 2 * pad, 2 + 2 * pad);
    g.fillRect(2 - pad, -3 - pad, 2 + 2 * pad, 3 + 2 * pad);
    g.fillRect(-1 - pad, -pad, 5 + 2 * pad, 2 + 2 * pad);
  }
  g.restore();
}

export function grubeZeichnen(g: Stift, pit: readonly number[], h: number, tipper: boolean) {
  const [cx, cy, rx, ry] = pit;
  const py = h + cy;
  g.save();
  if (tipper) {
    // Diagonal mine-cart rail spur running beneath the quarry tipper wagon
    g.save();
    g.translate(106, h - 74);
    g.rotate(0.55);
    g.fillStyle = "#5c453a";
    for (let x = 0; x < 146; x += 7) g.fillRect(x, -6, 2.2, 12);
    g.fillStyle = "#8a8685";
    g.fillRect(0, -3.5, 146, 1.3);
    g.fillRect(0, 2.2, 146, 1.3);
    g.restore();
  }
  for (const [scale, fill] of [
    [1.14, "#c88a5d"],
    [1.02, "#362834"],
    [0.96, "#8e5c48"],
    [0.74, "#674546"],
    [0.52, "#46313e"],
  ] as const) {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(cx, py, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
