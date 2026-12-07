import { imPolygon, type Wasserlauf } from "./wasserlauf";
import type { Anlauf, Punkt } from "./anfahrten";
import type { Rechteck, Zufall } from "./anfahrtsbild-gelaende";
import { einfahrtFrei, einfahrtPunkt } from "./anfahrtsbild-marken";
import { blockiertKorridor, type Korridor } from "./stadtkorridor";
import { DICHTE } from "./bildraum";
import { segAbstand as streckenAbstand, strecken } from "./abzweig";

export const modelle = [
  "bluff",
  "rocks",
  "crane",
  "windPump",
  "conveyor",
  "shed",
  "tyres",
  "barrels",
  "dornbusch",
  "bus",
  "kapokPalm",
  "timberShed",
  "jungleLogs",
  "wurzelbogen",
  "canopyWinch",
  "rootFoot",
  "iceBank",
  "iceCabin",
  "icePlow",
  "windSock",
  "quayBollards",
  "harbourLamp",
  "breakerBow",
  "iceFloe",
  "brickWorks",
  "waterTower",
  "citySkip",
  "workbench",
  "roadTyre",
  "slatBox",
  "blueDrum",
] as const;
type Modell = (typeof modelle)[number];
const leitmotiv: Record<string, Modell[]> = {
  hof: ["shed", "workbench", "tyres"],
  prallhof: ["bus", "tyres", "barrels"],
  verladeplatz: ["crane", "bus", "slatBox"],
  staubtrichter: ["windPump", "bluff", "dornbusch"],
  kippwerk: ["conveyor", "crane", "rocks"],
  palmenlager: ["kapokPalm", "timberShed", "jungleLogs"],
  seilfaehre: ["canopyWinch", "timberShed", "slatBox"],
  wurzelbogen: ["wurzelbogen", "rootFoot", "kapokPalm"],
  stauholz: ["jungleLogs", "timberShed", "rootFoot"],
  kronenwinde: ["canopyWinch", "kapokPalm", "jungleLogs"],
  raeumhof: ["icePlow", "iceCabin", "windSock"],
  schlepperkaje: ["quayBollards", "harbourLamp", "blueDrum"],
  schollenpost: ["iceCabin", "iceFloe", "slatBox"],
  pressruecken: ["iceBank", "windSock", "icePlow"],
  eisbrecher: ["breakerBow", "harbourLamp", "quayBollards"],
  hinterhof: ["brickWorks", "waterTower", "citySkip"],
  lieferfenster: ["brickWorks", "citySkip", "blueDrum"],
  wagenschuppen: ["brickWorks", "workbench", "slatBox"],
  flachwagen: ["waterTower", "brickWorks", "citySkip"],
  hochbahn: ["brickWorks", "waterTower", "blueDrum"],
};
const bestand: Record<Anlauf["biom"], Modell[]> = {
  wueste: ["bluff", "rocks", "dornbusch", "rocks", "dornbusch"],
  dschungel: ["kapokPalm", "rootFoot", "kapokPalm", "rootFoot"],
  eis: ["iceBank", "iceFloe", "iceBank"],
  stadt: ["brickWorks", "citySkip", "slatBox", "workbench"],
};
type Objekt = { x: number; y: number; groesse: number; frame: number; radius: number };
const zellen = [
  23, 15, 28, 21, 28, 35, 16, 8, 10, 31, 29, 33, 23, 34, 25, 11, 26, 32, 24, 18, 19, 17, 37, 32, 40, 25, 25,
  12, 6, 7, 6,
];

function abstand(p: Punkt, a: Punkt, b: Punkt) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

// Whether a model may stand at `o`: off the field, the roads, the shortcut and the models placed before it.
export function frei(o: Objekt, b: Anlauf, height: number, andere: Objekt[]) {
  // The atlas pivot sits under the canopy, so check the crown and the foot separately.
  const krone = { x: o.x, y: o.y - o.radius * 0.47 },
    r = o.radius + 2;
  if (krone.x > -r && krone.x < 320 + r && krone.y > -r && krone.y < height + r) return false;
  if (
    einfahrtFrei(b, height) &&
    abstand(krone, b.punkte[0], einfahrtPunkt(b.punkte, 1400)) < r + b.breite / 2
  )
    return false;
  for (const s of strecken(b)) if (streckenAbstand(krone, s.a, s.b) < r + s.halb) return false;
  // Nor on a shortcut: Loading Yard had a bus on its passage, and the painted map drove through it (Stefan,
  // 7 December 2026).
  const kurz = b.abkuerzung;
  if (kurz && [krone, o].some((p) => abstand(p, kurz.von, kurz.bis) < r + kurz.breite / 2)) return false;
  return andere.every((a) => Math.hypot(a.x - o.x, a.y - o.y) > (a.radius + o.radius) * 0.86);
}

type Seite = HTMLImageElement | HTMLCanvasElement;

function schattenAtlas(src: Seite) {
  const canvas = document.createElement("canvas");
  canvas.width = src.width;
  canvas.height = src.height;
  const g = canvas.getContext("2d")!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#463941";
  g.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

// The atlas is one page of 192 px tiles on phones and three of 384 px tiles on wide screens.
function zeichnen(g: CanvasRenderingContext2D, o: Objekt, atlas: Seite[]) {
  const feld = 96 * DICHTE,
    spalten = Math.floor(atlas[0].width / feld),
    jeSeite = spalten * Math.floor(atlas[0].height / feld),
    k = o.frame % jeSeite;
  const seite = atlas[Math.floor(o.frame / jeSeite)],
    sx = (k % spalten) * feld,
    sy = Math.floor(k / spalten) * feld;
  g.drawImage(seite, sx, sy, feld, feld, -48 * o.groesse, -63.36 * o.groesse, 96 * o.groesse, 96 * o.groesse);
}

type Stellen = (x: number, y: number, mesh: Modell, groesse: number) => boolean;

function kurvengruppen(bahn: Anlauf, held: Modell[], stelle: Stellen, z: Zufall) {
  const punkte = bahn.punkte;
  for (const [i, k] of [0, Math.floor(punkte.length * 0.43), punkte.length - 2].entries()) {
    const p = punkte[k],
      next = punkte[k + 1],
      tangent = Math.atan2(next.y - p.y, next.x - p.x);
    for (let j = 0; j < 28; j++) {
      const a = tangent + (j % 2 ? -1 : 1) * (1 + z() * 1.25),
        dist = bahn.breite / 2 + 25 + z() * 34;
      const x = p.x + Math.cos(a) * dist,
        y = p.y + Math.sin(a) * dist;
      if (!stelle(x, y, held[i], 0.94 + z() * 0.15)) continue;
      for (let n = 0; n < 8; n++) {
        const d = (n % 2 ? -1 : 1) * (23 + z() * 28),
          v = (z() - 0.5) * 27;
        stelle(
          x + d * Math.cos(tangent) - v * Math.sin(tangent),
          y + d * Math.sin(tangent) + v * Math.cos(tangent),
          held[(i + 1 + (n % 2)) % held.length],
          0.51 + z() * 0.24,
        );
      }
      break;
    }
  }
}

function zeichneAlle(g: CanvasRenderingContext2D, objekte: Objekt[], atlas: Seite[]) {
  const schatten = atlas.map(schattenAtlas);
  objekte.sort((a, b) => a.y - b.y);
  for (const o of objekte) {
    g.save();
    g.translate(o.x + 1, o.y);
    g.transform(1, 0, -0.7, 0.53, 0, 0);
    g.globalAlpha = 0.23;
    zeichnen(g, o, schatten);
    g.restore();
  }
  for (const o of objekte) {
    g.save();
    g.translate(o.x, o.y);
    zeichnen(g, o, atlas);
    g.restore();
  }
}

type Sperren = { lauf?: Wasserlauf; korridor?: Korridor; sperren?: { x: number; y: number; r: number }[] };

function belegt(info: Sperren, x: number, y: number, radius: number) {
  if (blockiertKorridor(info.korridor, x, y, radius)) return true;
  if (info.sperren?.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + radius * 0.8)) return true;
  return !!info.lauf && imPolygon({ x, y }, info.lauf.ufer);
}

export function requisitenbild(
  g: CanvasRenderingContext2D,
  atlas: HTMLImageElement[],
  r: Rechteck,
  info: {
    bahn: Anlauf;
    height: number;
    id: string;
    lauf?: Wasserlauf;
    torY: number;
    korridor?: Korridor;
    sperren?: { x: number; y: number; r: number }[];
  },
  z: Zufall,
) {
  const { bahn, height, id } = info,
    held = leitmotiv[id],
    umfeld = bestand[bahn.biom],
    objekte: Objekt[] = [];
  if (bahn.biom === "stadt") return;
  function stelle(x: number, y: number, mesh: Modell, groesse: number) {
    const index = modelle.indexOf(mesh),
      radius = zellen[index] * groesse;
    if (x + radius > 320 && Math.abs(y - info.torY) < 36 + radius) return false;
    if (belegt(info, x, y, radius)) return false;
    if (x - r.x < radius || r.x + r.w - x < radius || y - r.y < radius * 1.6 || r.y + r.h - y < radius)
      return false;
    const o = { x, y, groesse, radius, frame: index * 2 + Math.floor(z() * 2) };
    if (!frei(o, bahn, height, objekte)) return false;
    objekte.push(o);
    return true;
  }
  kurvengruppen(bahn, held, stelle, z);
  const dichte = bahn.biom === "dschungel" ? 3100 : 4100;
  for (let i = 0; i < (r.w * r.h) / dichte; i++) {
    const x = r.x + z() * r.w,
      y = r.y + z() * r.h,
      a = z() * Math.PI,
      mesh = umfeld[Math.floor(z() * umfeld.length)];
    if (!stelle(x, y, mesh, 0.54 + z() * 0.53)) continue;
    const anzahl = 1 + Math.floor(z() * 4);
    for (let n = 0; n < anzahl; n++) {
      const d = (n % 2 ? -1 : 1) * (13 + z() * 28);
      stelle(
        x + Math.cos(a) * d,
        y + Math.sin(a) * d + (z() - 0.5) * 9,
        umfeld[Math.floor(z() * umfeld.length)],
        0.38 + z() * 0.31,
      );
    }
  }
  zeichneAlle(g, objekte, atlas);
  // Where they stand, for the rendered picture (`werkstatt/nachtrender`) to stand the same models there.
  return objekte.map((o) => ({
    mesh: modelle[o.frame >> 1],
    x: o.x,
    y: o.y,
    groesse: o.groesse,
    seite: o.frame % 2,
  }));
}
