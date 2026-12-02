import { dachaufbau, ladenfront, type Haus } from "./stadtlicht";
import { zeichneHaus } from "./stadtwelt";
import { wuerfel } from "./wuestenfels";

type Stift = CanvasRenderingContext2D;
// A structure standing on the yard's north edge: its front foot lies on y = 0 and it rises northwards.
export type Bau = { x: number; w: number; seed: number };
type Zufall = () => number;
const wahl = <T>(liste: readonly T[], z: Zufall) => liste[Math.floor(z() * liste.length)];

function wurf(g: Stift, o: Bau, h: number, tief: number) {
  g.fillStyle = "rgba(30,24,34,.22)";
  g.beginPath();
  g.moveTo(o.x + o.w, 0);
  g.lineTo(o.x + o.w + h * 0.5, -h * 0.12);
  g.lineTo(o.x + o.w + h * 0.5, -h * 0.12 - tief);
  g.lineTo(o.x + o.w, -h - tief);
  g.closePath();
  g.fill();
  g.fillRect(o.x + 2, 0, o.w + h * 0.3, 5);
}

type Halle = {
  wand: readonly string[];
  dach: readonly string[];
  tor: string;
  licht: string;
  tinte: string;
  h: readonly [number, number];
  schnee?: true;
};
export const HALLEN = {
  wueste: {
    wand: ["#3f9a94", "#c9744c", "#d9c79c", "#8a9aa0"],
    dach: ["#5f7f96", "#a65b3f", "#77858c"],
    tor: "#3a2f3a",
    licht: "#ffd98a",
    tinte: "#4b2a35",
    h: [15, 24],
  },
  dschungel: {
    wand: ["#a9794d", "#8f6541", "#b58a5c"],
    dach: ["#2f6f6a", "#3d7f73", "#57683a"],
    tor: "#3a2a22",
    licht: "#ffd98a",
    tinte: "#2c241c",
    h: [13, 19],
  },
  eis: {
    wand: ["#e0703f", "#c94f3a", "#3f7f96", "#e6a23c"],
    dach: ["#f4fbfc"],
    tor: "#35505f",
    licht: "#ffe2a0",
    tinte: "#355a73",
    h: [12, 18],
    schnee: true,
  },
  stadt: {
    wand: ["#3d4a66", "#5b3b4a", "#3f5a50", "#6a6258"],
    dach: ["#323850", "#42374f", "#2c4154"],
    tor: "#161826",
    licht: "#ffd166",
    tinte: "#121421",
    h: [12, 16],
  },
} satisfies Record<string, Halle>;

function tore(g: Stift, o: Bau, h: number, s: Halle, z: Zufall) {
  for (let x = o.x + 4; x + 11 < o.x + o.w - 3; x += 15) {
    const hoch = Math.min(h - 4, 11);
    if (z() < 0.3) {
      g.fillStyle = s.tinte;
      g.fillRect(x + 1.5, -hoch - 0.5, 8, 6);
      g.fillStyle = z() < 0.6 ? s.licht : s.tor;
      g.fillRect(x + 2.2, -hoch + 0.2, 6.6, 4.6);
      continue;
    }
    g.fillStyle = s.tor;
    g.fillRect(x, -hoch, 11, hoch);
    g.fillStyle = "rgba(255,255,255,.13)";
    for (let y = -hoch + 1.4; y < -0.6; y += 2) g.fillRect(x + 0.7, y, 9.6, 0.6);
  }
}

// A corrugated workshop, a timber store, a polar hut or a row of lock-ups, by palette.
export function halle(g: Stift, o: Bau, s: Halle) {
  const z = wuerfel(o.seed),
    h = s.h[0] + z() * (s.h[1] - s.h[0]),
    tief = 8 + z() * 5;
  wurf(g, o, h, tief);
  g.fillStyle = s.tinte;
  g.fillRect(o.x - 0.8, -h - tief - 0.8, o.w + 1.6, h + tief + 0.8);
  g.fillStyle = wahl(s.wand, z);
  g.fillRect(o.x, -h, o.w, h);
  g.fillStyle = "rgba(20,14,24,.15)";
  for (let x = o.x + 1.6; x < o.x + o.w - 0.6; x += 2.4) g.fillRect(x, -h, 0.6, h);
  g.fillRect(o.x + o.w - 3.5, -h, 3.5, h);
  g.fillStyle = wahl(s.dach, z);
  g.fillRect(o.x, -h - tief, o.w, tief);
  g.fillStyle = s.schnee ? "rgba(120,170,195,.35)" : "rgba(20,14,24,.2)";
  for (let x = o.x + 2.5; x < o.x + o.w - 1; x += 3.4) g.fillRect(x, -h - tief, 0.7, tief);
  g.fillStyle = "rgba(255,255,255,.3)";
  g.fillRect(o.x, -h - tief, o.w, 1.2);
  g.fillStyle = s.tinte;
  g.fillRect(o.x - 0.8, -h - 0.5, o.w + 1.6, 1);
  tore(g, o, h, s, z);
}

type Kiste = { farben: readonly string[]; tinte: string; schnee?: true };
export const KISTEN = {
  wueste: { farben: ["#c9744c", "#3f9a94", "#d9c79c", "#b94f3f", "#58708a"], tinte: "#4b2a35" },
  eis: { farben: ["#e0703f", "#3f7f96", "#e6a23c", "#c94f3a", "#4f9a8a"], tinte: "#355a73", schnee: true },
  stadt: { farben: ["#3d4a66", "#5b3b4a", "#3f5a50", "#6a6258", "#7a4640"], tinte: "#121421" },
} satisfies Record<string, Kiste>;

// Freight containers, one or two high, with the lids of the top row showing.
export function container(g: Stift, o: Bau, s: Kiste) {
  const z = wuerfel(o.seed),
    n = Math.max(1, Math.round(o.w / 27)),
    w = o.w / n;
  wurf(g, o, 16, 7);
  for (let i = 0; i < n; i++) {
    const lagen = z() < 0.55 ? 2 : 1,
      x = o.x + i * w + (z() - 0.5) * 1.2;
    for (let lage = 0; lage < lagen; lage++) {
      const y = -lage * 10.4,
        deckel = lage === lagen - 1 ? 6.5 : 0;
      g.fillStyle = s.tinte;
      g.fillRect(x, y - 10.4 - deckel - 0.7, w - 0.6, 10.4 + deckel + 0.7);
      g.fillStyle = wahl(s.farben, z);
      g.fillRect(x + 0.7, y - 10.4 - deckel, w - 2, 10.4 + deckel - 0.7);
      g.fillStyle = s.schnee ? "#f4fbfc" : "rgba(255,255,255,.22)";
      g.fillRect(x + 0.7, y - 10.4 - deckel, w - 2, deckel);
      g.fillStyle = "rgba(20,14,24,.2)";
      for (let u = x + 2.2; u < x + w - 2; u += 1.9) g.fillRect(u, y - 9.6, 0.6, 8.4);
      g.fillRect(x + w - 6.4, y - 10.4, 0.7, 9.7);
    }
  }
}

const LACKE = ["#3f9a94", "#d4523f", "#f0c34a", "#e6d3a8", "#58708a", "#c9744c", "#8a9aa0", "#7a4a6a"];

// Pressed car wrecks stacked into a wall, the scrapyard's own masonry.
export function schrottwand(g: Stift, o: Bau) {
  const z = wuerfel(o.seed),
    n = Math.max(2, Math.round(o.w / 10)),
    w = o.w / n;
  wurf(g, o, 18, 5);
  for (let i = 0; i < n; i++) {
    const lagen = 2 + Math.floor(z() * 2.4);
    for (let lage = 0; lage < lagen; lage++) {
      const x = o.x + i * w,
        y = -lage * 6.6 - 6.6,
        oben = lage === lagen - 1 ? 4 : 0,
        lack = wahl(LACKE, z);
      g.fillStyle = "#4b2a35";
      g.fillRect(x, y - oben - 0.6, w, 6.6 + oben + 0.6);
      g.fillStyle = lack;
      g.fillRect(x + 0.6, y - oben, w - 1.2, 6 + oben);
      g.fillStyle = "rgba(255,255,255,.28)";
      g.fillRect(x + 0.6, y - oben, w - 1.2, oben);
      g.fillStyle = "rgba(40,24,34,.32)";
      g.fillRect(x + 0.6, y + 2.4 + z() * 1.6, w - 1.2, 0.7);
      g.fillRect(x + 1.5 + z() * (w - 4), y + 0.4, 0.7, 5.4);
      g.fillStyle = z() < 0.5 ? "#26222b" : "rgba(190,225,235,.75)";
      g.fillRect(x + 1.4 + z() * (w - 6), y + 0.9, 2.6, 1.7);
    }
  }
}

// Felled trunks stacked across the edge, seen on their cut faces.
export function holzpolter(g: Stift, o: Bau) {
  const z = wuerfel(o.seed),
    r = 3.1,
    n = Math.floor(o.w / (2 * r));
  wurf(g, o, 15, 3);
  for (let lage = 0; lage < 3; lage++)
    for (let i = 0; i < n - lage; i++) {
      const x = o.x + r + lage * r + i * 2 * r + (o.w - n * 2 * r) / 2,
        y = -r - lage * r * 1.72;
      for (const [farbe, mass] of [
        ["#3a2a22", 1],
        ["#7a573f", 0.9],
        [z() < 0.5 ? "#e3c088" : "#d4ab72", 0.72],
        ["#b98d5a", 0.36],
        ["#e3c088", 0.24],
      ] as const) {
        g.fillStyle = farbe;
        g.beginPath();
        g.arc(x, y, r * mass, 0, Math.PI * 2);
        g.fill();
      }
    }
  g.fillStyle = "#3a2a22";
  for (const x of [o.x + 1, o.x + o.w - 2.6]) g.fillRect(x, -13, 1.6, 13);
}

const PLAKATE = ["#59d4e8", "#ff6b8b", "#ffd166", "#7dffb0", "#c59bff"];

// A brick yard wall under lit hoardings.
export function plakatwand(g: Stift, o: Bau) {
  const z = wuerfel(o.seed);
  wurf(g, o, 12, 2);
  g.fillStyle = "#121421";
  g.fillRect(o.x - 0.8, -14.6, o.w + 1.6, 14.6);
  g.fillStyle = "#6f403b";
  g.fillRect(o.x, -12, o.w, 12);
  g.fillStyle = "rgba(20,14,24,.25)";
  for (let y = -10; y < 0; y += 2) g.fillRect(o.x, y, o.w, 0.5);
  g.fillStyle = "#8d98ba";
  g.fillRect(o.x, -13.8, o.w, 1.8);
  for (let x = o.x + 4; x + 22 < o.x + o.w; x += 30) {
    const farbe = wahl(PLAKATE, z);
    g.fillStyle = "#11131f";
    g.fillRect(x, -24, 22, 13);
    g.shadowColor = farbe;
    g.shadowBlur = 6;
    g.fillStyle = farbe;
    g.fillRect(x + 1.2, -22.8, 19.6, 10.6);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(17,19,31,.75)";
    g.fillRect(x + 3, -20.6, 9 + z() * 6, 2);
    g.fillRect(x + 3, -17, 6 + z() * 9, 1.4);
  }
}

// The back of a city block: the street houses' own drawing, with its foot on the yard edge.
export function hinterhaus(g: Stift, o: Bau) {
  const z = wuerfel(o.seed),
    d = 16 + z() * 8;
  const haus: Haus = {
    x: o.x + o.w / 2,
    y: -d / 2,
    w: o.w - 1,
    d,
    h: 24 + z() * 26,
    stil: Math.floor(z() * 4),
    seed: Math.floor(z() * 1e9),
  };
  zeichneHaus(g, haus);
  dachaufbau(g, haus);
  ladenfront(g, haus);
}
