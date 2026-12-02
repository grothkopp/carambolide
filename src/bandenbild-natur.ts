import type { Anlauf } from "./anfahrten";
import type { Rand } from "./bandenbild-bau";
import {
  kasten,
  linie,
  ort,
  oval,
  rausch,
  reihe,
  schatten,
  stelle,
  strich,
  type Blick,
  type Toene,
} from "./bandenstift";

type Biom = Anlauf["biom"];

type Walze = {
  r: number;
  haut: string;
  hell: string;
  dunkel: string;
  stirn: string;
  ring: string;
  holz: boolean;
};
const WALZEN: Record<string, Walze> = {
  stamm: {
    r: 2,
    haut: "#7d583d",
    hell: "#a88158",
    dunkel: "#4a3324",
    stirn: "#e3c088",
    ring: "#b98d5a",
    holz: true,
  },
  wueste: {
    r: 1.7,
    haut: "#b8683f",
    hell: "#e39a66",
    dunkel: "#7a4030",
    stirn: "#4b2a35",
    ring: "#8a8f92",
    holz: false,
  },
  eis: {
    r: 1.7,
    haut: "#b9cbd3",
    hell: "#f3f8f9",
    dunkel: "#6f8c9b",
    stirn: "#355a73",
    ring: "#f0c34a",
    holz: false,
  },
};

// A felled trunk or a pipeline lying along the edge, with its cut face towards the camera.
export function walze(b: Blick, art: string): Rand {
  const f = WALZEN[art],
    z = f.r * 0.9,
    u0 = 0.5,
    u1 = b.l - 0.5,
    nah = b.s > 0 ? u1 : u0;
  schatten(b, f.r, f.r * 1.7);
  if (!f.holz)
    for (const u of [u0 + 2.5, u1 - 2.5])
      kasten(b, { u0: u - 0.6, u1: u + 0.6, r: f.r * 0.8, z1: 0.9 }, [f.dunkel, f.stirn, f.stirn]);
  strich(b.g, f.dunkel, 2 * f.r, ort(b, u0, 0, z * 0.8), ort(b, u1, 0, z * 0.8));
  strich(b.g, f.haut, 1.6 * f.r, ort(b, u0, 0, z * 1.15), ort(b, u1, 0, z * 1.15));
  strich(b.g, f.hell, 0.45 * f.r, ort(b, u0 + 0.8, 0, z * 1.8), ort(b, u1 - 0.8, 0, z * 1.8));
  reihe(b, f.holz ? 5 : 8.5, (u, i, w) => {
    const x = u + w * (0.25 + 0.5 * rausch(b.nr, i));
    if (f.holz) linie(b, [x, 0, z * 1.25], [x + 2.2, 0, z * 1.3], f.dunkel, 0.3);
    else strich(b.g, f.ring, 0.9, ort(b, x, -f.r * 0.86, z), ort(b, x, f.r * 0.86, z));
  });
  b.g.save();
  b.g.translate(...ort(b, nah, 0, z));
  for (const [farbe, mass] of [
    [f.dunkel, 1],
    [f.stirn, 0.86],
    [f.ring, 0.5],
    [f.stirn, 0.36],
  ] as const)
    oval(b.g, farbe, 0, 0, [(f.r * Math.abs(b.s) * 0.75 + 0.12) * mass, f.r * mass]);
  b.g.restore();
  if (f.holz && b.nr % 3 === 0)
    stelle(b, [b.l * 0.62, 0, z * 1.9], (g) => {
      oval(g, "#4d7a37", 0, 0, [2.6, 0.9]);
      oval(g, "#7fa64b", -0.6, -0.3, [1.4, 0.5]);
    });
  return [b.seite * f.r * 0.5, z * 1.95];
}

const REIFEN: Record<string, [Toene, Toene]> = {
  wueste: [
    ["#e8705a", "#b8432f", "#2a2530"],
    ["#f6ead0", "#c9bb9c", "#2a2530"],
  ],
  stadt: [
    ["#f5cf62", "#c79a2e", "#191c2b"],
    ["#59627f", "#363c54", "#191c2b"],
  ],
};

// Painted racing tyres in two bolted layers. Loose black tyres stay breakable props.
export function reifen(b: Blick, biom: Biom): Rand {
  const farben = REIFEN[biom] ?? REIFEN.wueste;
  schatten(b, 1.6, 2.6);
  reihe(b, 2.9, (u, i, w) => {
    for (const lage of [0, 1]) {
      const t = farben[(i + lage + b.nr) % 2];
      stelle(b, [u + w / 2, 0, lage * 1.25], (g) => {
        oval(g, t[1], 0, -0.1, [1.55, 1.2]);
        oval(g, t[0], 0, -1.05, [1.55, 1.15]);
        oval(g, t[2], 0, -1.05, [0.8, 0.55]);
      });
    }
  });
  return [b.seite * 1.5, 1.3];
}

const SCHNEE = { r: 2.4, h: 3, fuss: "#8fb6c8", mitte: "#cfe3ea", kamm: "#ffffff", fleck: "#a9cbd8" };

// A ploughed bank of snow, lumpy along its crest.
export function wall(b: Blick): Rand {
  const f = SCHNEE,
    g = b.g;
  g.lineCap = "round";
  schatten(b, f.r, f.h);
  strich(g, f.fuss, 2 * f.r, ort(b, 0, 0, 0.3), ort(b, b.l, 0, 0.3));
  strich(g, f.mitte, 1.5 * f.r, ort(b, 0, 0, f.h * 0.5), ort(b, b.l, 0, f.h * 0.5));
  reihe(b, 5.5, (u, i, w) => {
    const hoch = f.h * (0.55 + 0.3 * rausch(b.nr, i));
    stelle(b, [u + w / 2, 0, hoch], (stift) => {
      oval(stift, f.mitte, 0, 0, [w * 0.62, f.r * 0.74]);
      oval(stift, f.kamm, -w * 0.06, -f.r * 0.2, [w * 0.5, f.r * 0.42]);
      if (rausch(b.nr + 5, i) < 0.35) oval(stift, f.fleck, w * 0.2, f.r * 0.5, [0.9, 0.5]);
    });
  });
  g.lineCap = "butt";
  return [b.seite * f.r * 0.4, f.h * 0.95];
}

type Kette = { pfosten: Toene; kopf: string; seil: string; h: number };
const KETTEN: Record<string, Kette> = {
  kette: { pfosten: ["#59627f", "#3a4059", "#25293c"], kopf: "#f5cf62", seil: "#aab4d2", h: 2.7 },
  poller: { pfosten: ["#557a8c", "#3f6072", "#2f4a59"], kopf: "#f4ae5c", seil: "#d9b47c", h: 2.5 },
};

// Bollards with a slack chain or mooring rope: an edge that stops a car without walling the view.
export function kette(b: Blick, art: string): Rand {
  const f = KETTEN[art],
    g = b.g;
  schatten(b, 0.8, 1.6);
  reihe(b, 6.5, (u, i, w) => {
    g.strokeStyle = f.seil;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(...ort(b, u + 0.6, 0, f.h * 0.82));
    g.quadraticCurveTo(...ort(b, u + 0.6 + w / 2, 0, f.h * 0.1), ...ort(b, u + 0.6 + w, 0, f.h * 0.82));
    g.stroke();
    kasten(b, { u0: u, u1: u + 1.5, r: 0.75, z1: f.h }, f.pfosten);
    kasten(b, { u0: u - 0.2, u1: u + 1.7, r: 0.95, z0: f.h, z1: f.h + 0.6 }, [f.kopf, f.kopf, f.pfosten[2]]);
  });
  return [0, f.h];
}
