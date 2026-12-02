import type { Anlauf } from "./anfahrten";
import { gitter, mauer, palisade, planke, sperre, wellblech, type Rand } from "./bandenbild-bau";
import { kette, reifen, wall, walze } from "./bandenbild-natur";
import { hoehe, NIEDRIG, type Art, type Stueck } from "./bandenplan";
import { kasten, linie, type Blick, type Stift, type Toene } from "./bandenstift";

type Biom = Anlauf["biom"];
type Maler = (b: Blick, biom: Biom, v: number) => Rand;

const LICHT: Record<Biom, string> = {
  wueste: "#e5d7ae",
  dschungel: "#c5a36b",
  eis: "#fbf7e4",
  stadt: "#8d98ba",
};
const TUSCHE: Record<Biom, string> = {
  wueste: "#564239",
  dschungel: "#534534",
  eis: "#4d7d92",
  stadt: "#191c2b",
};
const PFOSTEN: Record<Biom, Toene> = {
  wueste: ["#a7a5a0", "#814c35", "#564239"],
  dschungel: ["#9b7952", "#664735", "#534534"],
  eis: ["#d8edf0", "#6599ad", "#80afbd"],
  stadt: ["#5d6582", "#363c54", "#25293c"],
};
// The yard's own edge shares one low kerb under whatever stands on it.
const BORD: Record<Biom, Toene> = {
  wueste: ["#cdc5b6", "#8f8780", "#6f6763"],
  dschungel: ["#94855a", "#5d5136", "#4a4130"],
  eis: ["#e3f0f4", "#86afc2", "#6a98ae"],
  stadt: ["#727b9c", "#454c66", "#30354a"],
};
const MALER: Record<Exclude<Art, "block" | "schranke">, Maler> = {
  planke,
  reifen,
  schwellen: (b, _, v) => palisade(b, "schwellen", v),
  bambus: (b, _, v) => palisade(b, "bambus", v),
  pfaehle: (b, _, v) => palisade(b, "pfaehle", v),
  bretter: (b, _, v) => palisade(b, "bretter", v),
  windzaun: (b, _, v) => palisade(b, "windzaun", v),
  rohr: (b, biom) => walze(b, biom === "eis" ? "eis" : "wueste"),
  stamm: (b) => walze(b, "stamm"),
  bruchstein: (b, _, v) => mauer(b, "bruchstein", v),
  steinmauer: (b, _, v) => mauer(b, "steinmauer", v),
  sockel: (b, _, v) => mauer(b, "sockel", v),
  ziegel: (b, _, v) => mauer(b, "ziegel", v),
  schneewall: wall,
  sperre,
  kette: (b) => kette(b, "kette"),
  poller: (b) => kette(b, "poller"),
  wellblech: (b, _, v) => wellblech(b, v),
  bauzaun: (b, _, v) => gitter(b, "bauzaun", v),
  maschendraht: (b, _, v) => gitter(b, "maschendraht", v),
};

export function blick(g: Stift, st: Stueck): Blick {
  const c = Math.cos(st.a),
    s = Math.sin(st.a);
  g.save();
  g.translate(st.x, st.y);
  g.rotate(st.a);
  return {
    g,
    a: st.a,
    c,
    s,
    k: Math.sign(c) || 1,
    l: st.laenge,
    nr: st.nr,
    seite: st.seite,
    bande: st.bande,
  };
}

// Every bank carries the same light strike line, whatever it is built from.
function prallkante(b: Blick, [v, z]: Rand, biom: Biom) {
  linie(b, [0, v, z - 0.3], [b.l, v, z - 0.3], TUSCHE[biom], 0.5);
  linie(b, [0, v, z], [b.l, v, z], LICHT[biom], 0.62);
  if (Math.abs(Math.sin(b.a * 2)) <= 0.35 || b.nr % 2) return;
  const mark = biom === "eis" ? "#ffffff" : biom === "dschungel" ? "#e5be70" : "#ffcf61";
  linie(b, [b.l * 0.52, v - 1.4, z], [b.l * 0.68, v + 1.4, z], "#292331", 2.4);
  linie(b, [b.l * 0.54, v - 1.4, z], [b.l * 0.7, v + 1.4, z], mark, 1.2);
}

export function stueckbild(g: Stift, st: Stueck, biom: Biom) {
  if (st.art === "block" || st.art === "schranke") return;
  const b = blick(g, st),
    maler = MALER[st.art],
    hoch = hoehe(st.art) > NIEDRIG && st.bande,
    hinten = -b.seite * 1.3;
  let rand: Rand;
  if (!st.bande) kasten(b, { u0: 0, u1: b.l, r: 1.5, z1: 0.7 }, BORD[biom]);
  if (!hoch) rand = maler(b, biom, 0);
  else if (b.seite === b.k) {
    maler(b, biom, hinten);
    rand = planke(b, biom, b.seite * 0.5);
  } else {
    rand = planke(b, biom, b.seite * 0.5);
    maler(b, biom, hinten);
  }
  if (st.bande) prallkante(b, rand, biom);
  if (st.anfang) {
    kasten(b, { u0: -0.8, u1: 0.8, r: 1, z1: hoehe(st.art) + 0.5 }, PFOSTEN[biom]);
    kasten(b, { u0: -1, u1: 1, r: 1.2, z0: hoehe(st.art) + 0.5, z1: hoehe(st.art) + 1 }, PFOSTEN[biom]);
  }
  g.restore();
}
