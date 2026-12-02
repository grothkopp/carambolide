import type { Punkt } from "./anfahrten";

type Stift = CanvasRenderingContext2D;
export type Platz = { x: number; y: number; r: number; seed: number };
export const TINTE = "#4b2a35";
export const SCHATTEN = "rgba(70, 57, 65, 0.24)";
const WAND = ["#e2805f", "#c4624e", "#9f4a43"];

export function wuerfel(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function vieleck(g: Stift, p: Punkt[]) {
  g.beginPath();
  g.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y);
  g.closePath();
}

function huelle(p: Punkt[]) {
  const s = [...p].sort((a, b) => a.x - b.x || a.y - b.y);
  const kreuz = (o: Punkt, a: Punkt, b: Punkt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const halb = (liste: Punkt[]) => {
    const h: Punkt[] = [];
    for (const q of liste) {
      while (h.length > 1 && kreuz(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  const unten = halb(s);
  return [...unten, ...halb(s.reverse())];
}

function stein(g: Stift, x: number, y: number, s: number, z: () => number) {
  const p = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2 + z() * 0.7;
    return { x: x + Math.cos(a) * s * (0.7 + z() * 0.5), y: y + Math.sin(a) * s * 0.62 };
  });
  g.fillStyle = SCHATTEN;
  g.beginPath();
  g.ellipse(x + s * 0.5, y + s * 0.2, s * 1.1, s * 0.5, 0, 0, Math.PI * 2);
  g.fill();
  vieleck(g, p);
  g.fillStyle = "#e58a67";
  g.fill();
  vieleck(g, [{ x, y: y - s * 0.1 }, p[0], p[1], p[2]]);
  g.fillStyle = "#b4584a";
  g.fill();
  vieleck(g, p);
  g.stroke();
}

function mitte(a: Punkt, b: Punkt, t: number) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function flanke(g: Stift, oben: [Punkt, Punkt], unten: [Punkt, Punkt], blick: number) {
  const band = (von: number, bis: number, farbe: string) => {
    vieleck(g, [
      mitte(oben[0], unten[0], von),
      mitte(oben[1], unten[1], von),
      mitte(oben[1], unten[1], bis),
      mitte(oben[0], unten[0], bis),
    ]);
    g.fillStyle = farbe;
    g.fill();
  };
  band(0, 1, WAND[blick < -0.35 ? 0 : blick > 0.35 ? 2 : 1]);
  band(0.1, 0.24, "rgba(250, 192, 150, 0.5)");
  band(0.5, 0.66, "rgba(104, 42, 52, 0.3)");
  band(0.84, 1, "rgba(104, 42, 52, 0.18)");
  g.beginPath();
  g.moveTo(oben[0].x, oben[0].y);
  g.lineTo(unten[0].x, unten[0].y);
  g.stroke();
}

// A table mountain seen from the yard camera: the plateau sits `hoch` above the foot ring.
export function tafelberg(g: Stift, m: Platz, stufe = 0) {
  const z = wuerfel(m.seed),
    n = 11,
    hoch = m.r * (0.46 + z() * 0.22);
  const form = Array.from({ length: n }, (_, i) => ({
    a: ((i + z() * 0.5) / n) * Math.PI * 2,
    d: 0.8 + z() * 0.28,
  }));
  const ring = (weit: number, dy: number) =>
    form.map(({ a, d }) => ({
      x: m.x + Math.cos(a) * m.r * d * weit,
      y: m.y + dy + Math.sin(a) * m.r * d * weit * 0.46,
    }));
  const fuss = ring(1, 0),
    dach = ring(0.8, -hoch);
  g.save();
  g.lineJoin = "round";
  g.lineWidth = 1.1;
  g.strokeStyle = TINTE;
  vieleck(g, huelle([...fuss, ...dach.map((p) => ({ x: p.x + hoch * 0.7, y: p.y + hoch * 0.47 }))]));
  g.fillStyle = SCHATTEN;
  g.fill();
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      a = (form[i].a + form[k].a + (k ? 0 : Math.PI * 2)) / 2;
    if (Math.sin(a) > -0.25) flanke(g, [dach[i], dach[k]], [fuss[i], fuss[k]], Math.cos(a));
  }
  vieleck(g, huelle([...fuss, ...dach]));
  g.stroke();
  vieleck(g, dach);
  g.fillStyle = "#f09c73";
  g.fill();
  g.stroke();
  vieleck(
    g,
    dach.map((p) => mitte({ x: m.x - m.r * 0.12, y: m.y - hoch - m.r * 0.05 }, p, 0.62)),
  );
  g.fillStyle = "#f8bd90";
  g.fill();
  g.lineWidth = 0.8;
  for (let i = 0; i < 4 + m.r / 9; i++) {
    const a = Math.PI * (0.08 + z() * 0.84),
      d = 1.02 + z() * 0.2;
    stein(g, m.x + Math.cos(a) * m.r * d, m.y + Math.sin(a) * m.r * 0.46 * d, 2 + z() * m.r * 0.07, z);
  }
  g.restore();
  if (!stufe && m.r > 42 && z() < 0.7)
    tafelberg(g, { x: m.x - m.r * 0.16, y: m.y - hoch + m.r * 0.04, r: m.r * 0.44, seed: m.seed + 7 }, 1);
}
