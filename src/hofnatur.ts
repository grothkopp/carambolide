import type { Anlauf } from "./anfahrten";
import type { Bau } from "./hofbauten";
import { eisGrat, farnBueschel, zeichneKrone } from "./naturwelt";
import { tafelberg, wuerfel } from "./wuestenfels";
import { agave, kaktus } from "./wuestenschmuck";

type Stift = CanvasRenderingContext2D;
type Biom = Anlauf["biom"];
type Zufall = () => number;
// A run of small table mountains closes the edge the way the desert around it is built.
export function felsband(g: Stift, o: Bau) {
  const z = wuerfel(o.seed);
  for (let x = o.x; x < o.x + o.w - 6;) {
    const r = Math.min(13 + z() * 10, Math.max(9, (o.x + o.w - x) / 1.7));
    tafelberg(g, { x: x + r * 0.95, y: -0.43 * r, r, seed: Math.floor(z() * 1e9) }, 1);
    x += r * 1.55;
  }
}

// Pressure ridges of the pack ice, pushed up against the yard.
export function eisband(g: Stift, o: Bau) {
  const z = wuerfel(o.seed);
  for (let x = o.x + 9; x < o.x + o.w - 5; x += 15 + z() * 9) eisGrat(g, x, -6, 11 + z() * 8, 13 + z() * 11);
}

// Buttressed trunks stand on the edge and carry the forest canopy over it.
export function urwald(g: Stift, o: Bau) {
  const z = wuerfel(o.seed),
    kronen: Parameters<typeof zeichneKrone>[1][] = [];
  for (let x = o.x + 7; x < o.x + o.w - 4; x += 13 + z() * 9) {
    const breit = 2.4 + z() * 1.6,
      hoch = 15 + z() * 9;
    g.fillStyle = "rgba(22,39,25,.3)";
    g.fillRect(x - breit, 0, breit * 2 + 5, 3.4);
    g.fillStyle = "#3a2a22";
    g.beginPath();
    g.moveTo(x - breit * 2.3, 0);
    g.quadraticCurveTo(x - breit, -3, x - breit, -hoch);
    g.lineTo(x + breit, -hoch);
    g.quadraticCurveTo(x + breit, -3, x + breit * 2.3, 0);
    g.closePath();
    g.fill();
    g.fillStyle = "#6b4a33";
    g.fillRect(x - breit + 0.8, -hoch, breit * 1.2, hoch - 2.4);
    g.fillStyle = "#8f6a48";
    g.fillRect(x - breit + 0.8, -hoch, breit * 0.45, hoch - 3);
    kronen.push({
      x: x + (z() - 0.5) * 6,
      y: -hoch - 5 - z() * 7,
      r: 12 + z() * 8,
      farb: Math.floor(z() * 3),
      seed: Math.floor(z() * 1e9),
    });
    farnBueschel(g, x + breit * 2 + z() * 4, -1.5, z);
  }
  kronen.sort((p, q) => p.y - q.y);
  for (const k of kronen) zeichneKrone(g, k);
}

function brocken(g: Stift, x: number, y: number, s: number, farben: readonly [string, string, string]) {
  g.fillStyle = "rgba(30,24,34,.2)";
  g.beginPath();
  g.ellipse(x + s * 0.4, y + s * 0.1, s * 1.1, s * 0.45, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = farben[1];
  g.strokeStyle = farben[2];
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x - s, y);
  g.lineTo(x - s * 0.6, y - s * 0.8);
  g.lineTo(x + s * 0.3, y - s);
  g.lineTo(x + s, y - s * 0.3);
  g.lineTo(x + s * 0.8, y + s * 0.2);
  g.lineTo(x - s * 0.5, y + s * 0.3);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = farben[0];
  g.beginPath();
  g.moveTo(x - s * 0.6, y - s * 0.8);
  g.lineTo(x + s * 0.3, y - s);
  g.lineTo(x + s * 0.1, y - s * 0.3);
  g.lineTo(x - s * 0.7, y - s * 0.2);
  g.closePath();
  g.fill();
}

function tonne(g: Stift, x: number, y: number, z: Zufall) {
  const farbe = ["#3f5a50", "#5b3b4a", "#3d4a66"][Math.floor(z() * 3)];
  g.fillStyle = "rgba(10,11,20,.4)";
  g.fillRect(x - 1.6, y - 0.6, 5.6, 1.8);
  g.fillStyle = "#121421";
  g.fillRect(x - 2.6, y - 6.2, 5.2, 6.2);
  g.fillStyle = farbe;
  g.fillRect(x - 2, y - 4.6, 4, 4);
  g.fillStyle = "#8d98ba";
  g.fillRect(x - 2.3, y - 5.8, 4.6, 1.2);
}

// Small growth and rubble just outside the fence, so its line no longer reads as ruled.
export function saumstueck(g: Stift, biom: Biom, p: { x: number; y: number; s: number }, z: Zufall) {
  const { x, y, s } = p;
  if (biom === "wueste") {
    if (z() < 0.4) agave(g, x, y, 2.6 + s * 2.4, z);
    else if (z() < 0.25) kaktus(g, x, y, 6 + s * 5, z);
    else brocken(g, x, y, 1.6 + s * 2.6, ["#f09c73", "#c4624e", "#4b2a35"]);
  } else if (biom === "dschungel") {
    if (z() < 0.55) farnBueschel(g, x, y, z);
    else
      zeichneKrone(g, { x, y: y - 2, r: 4 + s * 5, farb: Math.floor(z() * 3), seed: Math.floor(z() * 1e9) });
  } else if (biom === "eis") {
    if (z() < 0.5) brocken(g, x, y, 1.6 + s * 3, ["#f2fbfc", "#a9cfdc", "#355a73"]);
    else brocken(g, x, y, 2 + s * 2.4, ["#ffffff", "#dcecf1", "#9fc3d2"]);
  } else if (z() < 0.5) tonne(g, x, y, z);
  else brocken(g, x, y, 1.2 + s * 1.6, ["#59627f", "#3a4059", "#121421"]);
}
