import type { Anlauf, Punkt } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { WIDTH } from "./bildraum";
import { kreuztWand, type Korridor } from "./stadtkorridor";
import { segAbstand as streckenAbstand, strecken } from "./abzweig";

export type Wand = {
  von: Punkt;
  bis: Punkt;
  bande: boolean;
  torfluegel?: true;
  starttor?: true;
  bruch?: 1 | 2;
  tor?: { ux: number; uy: number; weit: number };
  unsichtbar?: true;
};
type Biom = Anlauf["biom"];
export type Gelaende = { biom: Biom; id: string; bahn: Anlauf; height: number; korridor?: Korridor };

// Length of one piece and how far it rises on screen. Anything above NIEDRIG hides what lies north of it.
const ARTEN = {
  block: [0, 3],
  planke: [16, 3],
  reifen: [12, 3],
  schwellen: [14, 3.5],
  bambus: [14, 4.6],
  pfaehle: [14, 3.4],
  rohr: [26, 3],
  stamm: [26, 3.2],
  bruchstein: [18, 2.8],
  steinmauer: [18, 3.2],
  sockel: [18, 2.2],
  schneewall: [16, 3.2],
  sperre: [9, 3],
  kette: [13, 3.2],
  poller: [13, 3],
  wellblech: [12, 6.4],
  windzaun: [14, 5],
  ziegel: [18, 5.6],
  bretter: [15, 5.8],
  bauzaun: [14, 5.6],
  maschendraht: [14, 5.6],
  schranke: [15, 2],
} as const;
export type Art = keyof typeof ARTEN;
export const NIEDRIG = 3.6;
const BLOCK: Record<Biom, number> = { wueste: 18, dschungel: 20, eis: 13, stadt: 15 };
const BANDE: Record<Biom, Art[]> = {
  wueste: ["block", "planke", "reifen", "schwellen", "rohr", "bruchstein", "wellblech"],
  dschungel: ["block", "stamm", "bambus", "steinmauer", "planke"],
  eis: ["block", "schneewall", "pfaehle", "planke", "rohr", "windzaun"],
  stadt: ["block", "planke", "sperre", "ziegel", "bretter", "bauzaun"],
};
// The yard's own edge stops the car dead, so it wears softer things than the banks do.
export const HOF: Record<Biom, Art[]> = {
  wueste: ["maschendraht", "schwellen", "wellblech", "bruchstein"],
  dschungel: ["bambus", "steinmauer", "stamm"],
  eis: ["windzaun", "schneewall", "pfaehle", "poller"],
  stadt: ["bauzaun", "sockel", "ziegel", "kette"],
};

export type Stueck = {
  x: number;
  y: number;
  a: number;
  laenge: number;
  nr: number;
  art: Art;
  bande: boolean;
  seite: number;
  anfang: boolean;
};
type Lauf = { art?: Art; rest: number; nr: number; neu: boolean };

export const hoehe = (art: Art) => ARTEN[art][1];
export const nordkante = (w: Wand) => !w.bande && w.von.y === 0 && w.bis.y === 0;

export function wegNah(p: Punkt, bahn: Anlauf) {
  // To the nearest road's centre line, a narrower branch counted as if it had the main road's width.
  let nah = Infinity;
  for (const s of strecken(bahn))
    nah = Math.min(nah, streckenAbstand(p, s.a, s.b) - s.halb + bahn.breite / 2);
  return nah;
}

// Which side the car comes from, and which kinds may stand here without hiding road or yard.
function lage(w: Wand, info: Gelaende) {
  const { bahn, height } = info,
    a = Math.atan2(w.bis.y - w.von.y, w.bis.x - w.von.x),
    c = Math.cos(a),
    s = Math.sin(a);
  const m = { x: (w.von.x + w.bis.x) / 2, y: (w.von.y + w.bis.y) / 2 };
  const vor = (d: number) => ({ x: m.x - s * d, y: m.y + c * d });
  const seite = w.bande
    ? wegNah(vor(12), bahn) < wegNah(vor(-12), bahn)
      ? 1
      : -1
    : Math.sign((WIDTH / 2 - m.x) * -s + (height / 2 - m.y) * c) || 1;
  const steil = Math.abs(c) < 0.35;
  const frei = (hoch: number) =>
    (steil ? [w.von.y < w.bis.y ? w.von : w.bis] : [w.von, m, w.bis]).every((p) => {
      const q = { x: p.x, y: p.y - hoch - 3 };
      const imHof = q.x > -4 && q.x < WIDTH + 4 && q.y > -4 && q.y < height + 4;
      return (!imHof || !w.bande) && wegNah(q, bahn) > bahn.breite / 2 + (steil ? -2 : 4);
    });
  const erlaubt = (art: Art) => hoehe(art) <= NIEDRIG || ((steil || seite * c > 0.35) && frei(hoehe(art)));
  return { a, seite, erlaubt };
}

// A street or track through the wall keeps its barrier exactly as wide as the corridor.
function abschnitte(w: Wand, l: number, korridor: Korridor) {
  const quert = (t: number) =>
    kreuztWand(korridor, w.von.x + ((w.bis.x - w.von.x) * t) / l, w.von.y + ((w.bis.y - w.von.y) * t) / l);
  const teile: { von: number; bis: number; quer: boolean }[] = [];
  let von = 0,
    quer = quert(0.5);
  for (let t = 1; von < l; t++) {
    const jetzt = quert(Math.min(l, t + 0.5));
    if (jetzt === quer && t < l) continue;
    teile.push({ von, bis: Math.min(l, t), quer });
    von = t;
    quer = jetzt;
  }
  return teile;
}

function neuerLauf(lauf: Lauf, wahl: Art[], erlaubt: (art: Art) => boolean, z: () => number) {
  const frei = wahl.filter(erlaubt),
    andere = frei.filter((art) => art !== lauf.art),
    liste = andere.length ? andere : frei;
  lauf.art = liste[Math.floor(z() * liste.length)];
  lauf.rest = 64 + z() * 72;
  lauf.neu = true;
}

type Strecke = { w: Wand; a: number; seite: number; biom: Biom };

function lege(out: Stueck[], lauf: Lauf, s: Strecke, teil: { von: number; bis: number; art: Art }) {
  const { von, bis, art } = teil,
    lang = art === "block" ? BLOCK[s.biom] : art === "schranke" ? bis - von : ARTEN[art][0],
    n = Math.ceil((bis - von) / lang);
  for (let i = 0; i < n; i++) {
    const t = von + ((bis - von) * i) / n;
    out.push({
      x: s.w.von.x + Math.cos(s.a) * t,
      y: s.w.von.y + Math.sin(s.a) * t,
      a: s.a,
      laenge: (bis - von) / n,
      nr: lauf.nr++,
      art,
      bande: s.w.bande,
      seite: s.seite,
      anfang: lauf.neu && i === 0,
    });
  }
  lauf.neu = art === "schranke";
}

// One kind runs for several pieces and carries on round a bend before the next kind takes over.
function belege(out: Stueck[], lauf: Lauf, w: Wand, info: Gelaende, z: () => number) {
  const l = Math.hypot(w.bis.x - w.von.x, w.bis.y - w.von.y),
    { a, seite, erlaubt } = lage(w, info),
    wahl = (w.bande ? BANDE : HOF)[info.biom],
    strecke = { w, a, seite, biom: info.biom };
  for (const teil of abschnitte(w, l, info.korridor)) {
    if (teil.quer) lege(out, lauf, strecke, { ...teil, art: "schranke" });
    if (teil.quer || nordkante(w)) continue;
    for (let pos = teil.von; teil.bis - pos > 0.01;) {
      if (lauf.rest <= 0 || !erlaubt(lauf.art!)) neuerLauf(lauf, wahl, erlaubt, z);
      const rest = teil.bis - pos,
        nimm = rest - lauf.rest < 26 ? rest : lauf.rest;
      lege(out, lauf, strecke, { von: pos, bis: pos + nimm, art: lauf.art! });
      pos += nimm;
      lauf.rest -= nimm;
    }
  }
}

export function bandenplan(waende: Wand[], info: Gelaende) {
  const z = zufall(info.id + "-bande"),
    out: Stueck[] = [],
    lauf: Lauf = { rest: 0, nr: 0, neu: true };
  let davor: Wand | undefined;
  for (const w of waende) {
    if (w.torfluegel || w.starttor || (w.von.x === w.bis.x && w.von.y === w.bis.y)) continue;
    if (davor?.bis !== w.von || davor.bande !== w.bande) lauf.rest = 0;
    davor = w;
    belege(out, lauf, w, info, z);
  }
  return out.sort((p, q) => p.y + 0.5 * p.laenge * Math.sin(p.a) - q.y - 0.5 * q.laenge * Math.sin(q.a));
}
