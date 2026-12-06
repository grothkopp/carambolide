import type { Punkt } from "./anfahrten";

// The skatepark elements as drawn on the approach walls' canvas, a little 3D: a height `h` lifts a point up the
// screen by HOCH per unit, the way the slanted view shows height.
export const HOCH = 0.9,
  BETON = "#c9c2b4",
  KANTE = "#7d7468",
  TINTE = "#292331",
  STAHL = "#8d97a3";
export const hoch = (p: Punkt, h: number) => ({ x: p.x, y: p.y - h * HOCH });

export function flaeche(g: CanvasRenderingContext2D, punkte: Punkt[], farbe: string, rand = 0) {
  g.beginPath();
  punkte.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fillStyle = farbe;
  g.fill();
  if (!rand) return;
  g.lineWidth = rand;
  g.strokeStyle = TINTE;
  g.stroke();
}

export function linie(g: CanvasRenderingContext2D, punkte: Punkt[], breite: number, farbe: string) {
  g.beginPath();
  punkte.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.lineWidth = breite;
  g.strokeStyle = farbe;
  g.stroke();
}
