import type { Anlauf } from "./anfahrten";
import { flaeche, kasten, linie, ort, rausch, reihe, schatten, type Blick, type Toene } from "./bandenstift";

type Biom = Anlauf["biom"];
// Where the light strike line of a bank runs: across the piece and above the ground.
export type Rand = [v: number, z: number];

const PLANKE: Record<Biom, { holm: Toene; pfosten: Toene }> = {
  wueste: { holm: ["#d3d0c6", "#a09d95", "#77746f"], pfosten: ["#8a6a52", "#6d513d", "#564239"] },
  dschungel: { holm: ["#b99664", "#8f6b47", "#664735"], pfosten: ["#7a6a48", "#5d5136", "#4a4130"] },
  eis: { holm: ["#f4ae5c", "#dc8438", "#a9602b"], pfosten: ["#9cc0cc", "#6599ad", "#55869a"] },
  stadt: { holm: ["#9aa5c6", "#677090", "#3d4460"], pfosten: ["#4a516c", "#30354a", "#25293c"] },
};

export function planke(b: Blick, biom: Biom, v0 = 0): Rand {
  const p = PLANKE[biom],
    v = v0 + b.seite * 0.75,
    naht = v + b.k * 0.5;
  const holm = () => {
    kasten(b, { u0: 0, u1: b.l, r: 0.5, z0: 1.25, z1: 2.9, v }, p.holm);
    linie(b, [0.3, naht, 2.05], [b.l - 0.3, naht, 2.05], p.holm[2], 0.3);
  };
  const pfosten = () =>
    reihe(b, 7.5, (u) => kasten(b, { u0: u + 1.2, u1: u + 2.3, r: 0.6, z1: 2.6, v: v0 }, p.pfosten));
  schatten(b, 1.3, 2.4);
  if (b.seite === b.k) pfosten();
  holm();
  if (b.seite !== b.k) pfosten();
  return [v, 2.9];
}

type Pfahl = { w: number; h: number; streu: number; luft: number; r: number; toene: Toene[]; band: string };
const PFAEHLE = {
  schwellen: {
    w: 2.6,
    h: 3.3,
    streu: 0.9,
    luft: 0.25,
    r: 1.1,
    toene: [
      ["#8a6248", "#5f4333", "#4a3429"],
      ["#7a573f", "#553c2e", "#432f26"],
      ["#94694c", "#664836", "#4f372b"],
    ],
    band: "#b9b3a6",
  },
  bambus: {
    w: 1.5,
    h: 4.2,
    streu: 1,
    luft: 0.2,
    r: 0.7,
    toene: [
      ["#d9c877", "#b39f52", "#8a7a3c"],
      ["#c9b566", "#a08c45", "#786a33"],
      ["#b8c46c", "#8f9c4a", "#6c7737"],
    ],
    band: "#6b4a33",
  },
  pfaehle: {
    w: 2.4,
    h: 3.2,
    streu: 0.6,
    luft: 0.5,
    r: 1,
    toene: [
      ["#ffffff", "#6f5a4d", "#57463c"],
      ["#eaf5f7", "#7b6455", "#5e4c41"],
    ],
    band: "#d9b47c",
  },
  bretter: {
    w: 3,
    h: 5.6,
    streu: 0.25,
    luft: 0.12,
    r: 0.4,
    toene: [
      ["#5f7a8f", "#3f5a70", "#2c4153"],
      ["#7a5a70", "#5b3b4a", "#3f2a35"],
      ["#5a7a66", "#3f5a50", "#2c4139"],
      ["#8a8272", "#6a6258", "#4a443e"],
    ],
    band: "#1a1d2b",
  },
  windzaun: {
    w: 1.7,
    h: 4.8,
    streu: 0.3,
    luft: 0.8,
    r: 0.3,
    toene: [
      ["#d87a5c", "#b55843", "#8a4033"],
      ["#c96a50", "#a54d3b", "#7d392e"],
    ],
    band: "#3f6072",
  },
} satisfies Record<string, Pfahl>;

export function palisade(b: Blick, art: keyof typeof PFAEHLE, v = 0): Rand {
  const f: Pfahl = PFAEHLE[art],
    kante = v + b.k * f.r;
  schatten(b, f.r, f.h * 0.9);
  reihe(b, f.w, (u, i, w) => {
    const z1 = f.h + f.streu * (rausch(b.nr, i) - 0.5),
      ton = f.toene[Math.floor(rausch(b.nr + 3, i) * f.toene.length)];
    kasten(b, { u0: u + f.luft / 2, u1: u + w - f.luft / 2, r: f.r, z1, v }, ton);
  });
  for (const z of art === "windzaun" ? [1.4, 3.6] : [f.h * 0.6])
    linie(b, [0, kante, z], [b.l, kante, z], f.band, 0.42);
  return [v + b.seite * (f.r - 0.15), f.h - f.streu / 2];
}

type Stein = { r: number; h: number; toene: Toene; fuge: string; moos?: string };
const STEINE = {
  bruchstein: { r: 1.6, h: 2.6, toene: ["#f09c73", "#c4624e", "#9f4a43"], fuge: "#7d3a3a" },
  steinmauer: { r: 1.5, h: 3, toene: ["#a9ad8c", "#7f8669", "#666c55"], fuge: "#4c5340", moos: "#5f8a3c" },
  sockel: { r: 1.3, h: 2.2, toene: ["#8791b3", "#525a78", "#394058"], fuge: "#25293c" },
  ziegel: { r: 0.9, h: 5.2, toene: ["#8d98ba", "#7a4640", "#5c332f"], fuge: "#4a2926" },
} satisfies Record<string, Stein>;

export function mauer(b: Blick, art: keyof typeof STEINE, v = 0): Rand {
  const f: Stein = STEINE[art],
    kante = v + b.k * f.r,
    lagen = Math.max(2, Math.round(f.h / 1.3)),
    hoch = f.h / lagen;
  schatten(b, f.r, f.h);
  kasten(b, { u0: 0, u1: b.l, r: f.r, z1: f.h, v }, f.toene);
  for (let i = 0; i < lagen; i++) {
    if (i) linie(b, [0, kante, i * hoch], [b.l, kante, i * hoch], f.fuge, 0.26);
    for (let u = i % 2 ? 1.4 : 3.1; u < b.l; u += 3.4)
      linie(b, [u, kante, i * hoch], [u, kante, (i + 1) * hoch], f.fuge, 0.26);
  }
  reihe(b, 4.5, (u, i, w) => {
    const x = u + w * (0.3 + 0.4 * rausch(b.nr, i));
    linie(b, [x, v - f.r, f.h], [x + 0.5, v + f.r, f.h], f.fuge, 0.24);
    if (f.moos && rausch(b.nr + 7, i) < 0.45)
      flaeche(b.g, f.moos, [
        ort(b, x + 0.6, v - f.r * 0.6, f.h),
        ort(b, x + 2.8, v - f.r * 0.2, f.h),
        ort(b, x + 2.4, kante, f.h),
        ort(b, x + 1.8, kante, f.h - 0.9),
        ort(b, x + 0.9, kante, f.h),
      ]);
  });
  return [v + b.seite * (f.r - 0.2), f.h];
}

const BLECHE: Toene[] = [
  ["#a3c4bb", "#4f8a84", "#3b6b66"],
  ["#e0a070", "#a8583a", "#7d3f2b"],
  ["#f0e0b8", "#c2ab7c", "#93805c"],
  ["#b3b8b6", "#70787a", "#555c5e"],
];

export function wellblech(b: Blick, v = 0): Rand {
  const kante = v + b.k * 0.4;
  schatten(b, 0.6, 5.5);
  reihe(b, 6, (u, i, w) => {
    const t = BLECHE[Math.floor(rausch(b.nr + 1, i) * BLECHE.length)],
      h = 5.9 + rausch(b.nr, i + 9) * 0.9;
    kasten(b, { u0: u, u1: u + w, r: 0.4, z1: h, v }, t);
    for (let x = u + 0.7; x < u + w - 0.2; x += 1.25)
      linie(b, [x, kante, 0.2], [x, kante, h - 0.2], t[2], 0.3);
    if (rausch(b.nr, i + 4) < 0.5)
      flaeche(b.g, "rgba(125,63,43,.55)", [
        ort(b, u + w * 0.3, kante, h),
        ort(b, u + w * 0.62, kante, h),
        ort(b, u + w * 0.5, kante, h * 0.45),
      ]);
    kasten(b, { u0: u - 0.25, u1: u + 0.45, r: 0.6, z1: h + 0.5, v }, ["#8a6a52", "#564239", "#463530"]);
  });
  return [v + b.seite * 0.3, 6.2];
}

type Netz = { rahmen: Toene; netz: string; draht: string; fuss?: Toene; tafel?: [string, string] };
const NETZE = {
  bauzaun: {
    rahmen: ["#c3cbe0", "#8d98ba", "#5d6582"],
    netz: "rgba(141,152,186,.2)",
    draht: "rgba(190,200,228,.55)",
    fuss: ["#8b90a0", "#5a5f70", "#434756"],
    tafel: ["#e9573f", "#f6eedd"],
  },
  maschendraht: {
    rahmen: ["#c9c6bd", "#8f8c85", "#6d6a66"],
    netz: "rgba(96,88,90,.24)",
    draht: "rgba(74,66,70,.7)",
  },
} satisfies Record<string, Netz>;

export function gitter(b: Blick, art: keyof typeof NETZE, v = 0): Rand {
  const f: Netz = NETZE[art],
    h = 5.4;
  schatten(b, 0.5, 2.5);
  reihe(b, 7, (u, i, w) => {
    if (f.fuss) kasten(b, { u0: u - 1, u1: u + 1, r: 1.1, z1: 0.7, v }, f.fuss);
    flaeche(b.g, f.netz, [ort(b, u, v, 0.5), ort(b, u + w, v, 0.5), ort(b, u + w, v, h), ort(b, u, v, h)]);
    for (let x = u + 1; x < u + w; x += 1) linie(b, [x, v, 0.5], [x, v, h], f.draht, 0.14);
    for (let z = 1.2; z < h; z += 0.9) linie(b, [u, v, z], [u + w, v, z], f.draht, 0.14);
    if (f.tafel && (b.nr + i) % 2 === 0)
      for (let j = 0; j < 4; j++)
        linie(b, [u + 1 + j * 1.3, v, 3], [u + 2.3 + j * 1.3, v, 3], f.tafel[j % 2], 1.1);
    linie(b, [u, v, h], [u + w, v, h], f.rahmen[0], 0.6);
    linie(b, [u, v, 0.5], [u + w, v, 0.5], f.rahmen[1], 0.45);
    kasten(b, { u0: u - 0.3, u1: u + 0.3, r: 0.35, z1: h + 0.3, v }, f.rahmen);
  });
  return [v, h];
}

const SPERREN: Toene[] = [
  ["#f59a80", "#d4523f", "#a43a30"],
  ["#fbf7ec", "#cfc9bb", "#a39d92"],
];

export function sperre(b: Blick): Rand {
  const t = SPERREN[b.nr % 2];
  schatten(b, 1.6, 2.2);
  kasten(b, { u0: 0.25, u1: b.l - 0.25, r: 1.6, z1: 1.1 }, t);
  kasten(b, { u0: 0.7, u1: b.l - 0.7, r: 0.95, z0: 1.1, z1: 2.9 }, t);
  linie(b, [b.l * 0.35, 0, 2.9], [b.l * 0.65, 0, 2.9], t[2], 0.7);
  return [b.seite * 0.75, 2.9];
}
