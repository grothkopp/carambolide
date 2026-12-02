import type { Anlauf, Punkt } from "./anfahrten";
import { kreuztWand, startTor, type Korridor } from "./stadtkorridor";

export type Wand = { von: Punkt; bis: Punkt; torfluegel?: true; starttor?: true };
type Block = { x: number; y: number; a: number; laenge: number; nr: number };
type Biom = Anlauf["biom"];
type Ecke = [number, number];
type Stift = CanvasRenderingContext2D;

function flaeche(g: Stift, farbe: string, ecken: Ecke[]) {
  g.fillStyle = farbe;
  g.beginPath();
  g.moveTo(...ecken[0]);
  for (const e of ecken.slice(1)) g.lineTo(...e);
  g.closePath();
  g.fill();
}

function strich(g: Stift, farbe: string, breite: number, a: Ecke, b: Ecke) {
  g.strokeStyle = farbe;
  g.lineWidth = breite;
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}

const material = {
  wueste: {
    fuss: "#6d513d",
    seite: "#814c35",
    decke: "#a7a5a0",
    licht: "#e5d7ae",
    innen: "#564239",
    breit: 2,
    hoch: 2.4,
    laenge: 18,
  },
  dschungel: {
    fuss: "#514c34",
    seite: "#664735",
    decke: "#9b7952",
    licht: "#c5a36b",
    innen: "#534534",
    breit: 2.3,
    hoch: 3,
    laenge: 20,
  },
  eis: {
    fuss: "#769fae",
    seite: "#6599ad",
    decke: "#d8edf0",
    licht: "#fbf7e4",
    innen: "#80afbd",
    breit: 3.1,
    hoch: 3.8,
    laenge: 13,
  },
  stadt: {
    fuss: "#191c2b",
    seite: "#363c54",
    decke: "#5d6582",
    licht: "#8d98ba",
    innen: "#25293c",
    breit: 2.4,
    hoch: 3.3,
    laenge: 15,
  },
};

function besatz(g: Stift, b: Block, biom: Biom) {
  const x = b.laenge * 0.28;
  if (biom === "dschungel" && b.nr % 3 !== 1) {
    const y = b.nr % 2 === 0 ? -1.7 : 1.7;
    // The braided living roots hold a straight timber strike face below the leaves.
    for (const [w, h] of [
      [-3.1, -2.4],
      [2.5, -3.9],
      [4.8, 1.3],
    ]) {
      flaeche(g, "#556b3e", [
        [x, y],
        [x + w * 0.48 - h * 0.22, y + h * 0.45 + w * 0.22],
        [x + w, y + h],
        [x + w * 0.4 + h * 0.12, y + h * 0.45 - w * 0.12],
      ]);
      strich(g, "#9aa75e", 0.38, [x, y], [x + w * 0.74, y + h * 0.74]);
    }
  }
  if (biom === "wueste") {
    strich(g, "#4f4c4e", 2.3, [x, -2.8], [x, 2.8]);
    strich(g, "#a49d90", 1.3, [x - 0.3, -2.8], [x - 0.3, -1.8]);
    strich(g, "#efb36c", 1.15, [x - 0.4, 1.3], [x - 0.4, 2.3]);
  }
  const angled = Math.abs(Math.sin(b.a * 2)) > 0.35;
  if (angled && b.nr % 2 === 0) {
    // High-contrast ricochet stripes telegraph beveled bank corners at a glance.
    const mark = biom === "eis" ? "#ffffff" : biom === "dschungel" ? "#e5be70" : "#ffcf61";
    strich(g, "#292331", 2.4, [b.laenge * 0.52, -1.7], [b.laenge * 0.68, 1.7]);
    strich(g, mark, 1.2, [b.laenge * 0.54, -1.7], [b.laenge * 0.7, 1.7]);
  }
}

function naehte(g: Stift, b: Block, biom: Biom, versatz: Ecke) {
  const { nr, laenge: l } = b;
  const [x, y] = versatz;
  g.translate(x, y);
  if (biom === "dschungel") {
    for (const u of [2.4, l - 3]) {
      strich(g, "#514930", 1.5, [u, -2.1], [u - 0.6, 2.1]);
      strich(g, "#d5b888", 0.6, [u + 0.35, -2], [u - 0.2, 2]);
    }
    strich(g, "#826244", 0.44, [4.1, 0.4], [l - 4.4, -0.14]);
  } else if (biom === "eis") {
    const u = l * 0.39;
    flaeche(g, "#afcfd6", [
      [u - 2, -2.4],
      [u + 2, -1],
      [u + 0.4, -0.3],
      [u + 4, 2.6],
      [u - 0.75, 0.2],
      [u + 1, -1.1],
    ]);
    strich(g, "#f7f9f0", 0.48, [l * 0.58, 0.48], [l * 0.83, -0.23]);
  } else if (biom === "wueste") {
    strich(g, "#716e69", 0.66, [0.5, 0.4], [l - 0.4, 0.4]);
    strich(g, "#e0c397", 0.48, [0.5, -0.35], [l - 0.5, -0.35]);
    flaeche(g, "#ad6741", [
      [l * 0.54, -1.8],
      [l * 0.72, -1.7],
      [l * 0.69, -0.8],
      [l * 0.57, -0.53],
    ]);
    for (const u of [1.2, l - 1.6]) g.fillRect(u, -0.72, 0.76, 1);
  } else if (nr % 3 === 0) {
    for (const u of [3.2, 6.2]) {
      strich(g, "#7c693d", 1.9, [u, -1.9], [u + 1.6, 1.8]);
      strich(g, "#d4b568", 1.05, [u + 0.18, -1.9], [u + 1.7, 1.8]);
    }
  } else {
    strich(g, "#948b83", 0.53, [l * 0.7, -2.1], [l * 0.64, -0.25]);
    g.fillStyle = "#7e7874";
    g.fillRect(1.65, -0.45, 0.75, 0.9);
  }
}

function zeichnetBlock(g: Stift, b: Block, biom: Biom) {
  const m = material[biom],
    { laenge: l, nr } = b;
  const r = m.breit,
    c = Math.cos(b.a),
    s = Math.sin(b.a);
  const h = m.hoch * (biom === "eis" ? 0.8 + ((nr * 7) % 5) * 0.1 : 1);
  const dx = -s * h,
    dy = -c * h,
    k = Math.sign(c) || 1;
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.a);
  strich(g, "rgba(52,42,45,.21)", 2 * r + 1.1, [2.2 * c + s, -2.2 * s + c], [l + 2.2 * c + s, -2.2 * s + c]);
  strich(g, m.fuss, 2 * r, [0, 0], [l, 0]);
  flaeche(g, m.seite, [
    [0, k * r],
    [l, k * r],
    [l + dx, dy + k * r],
    [dx, dy + k * r],
  ]);
  const end = s > 0 ? l : 0;
  flaeche(g, m.innen, [
    [end, -r],
    [end, r],
    [end + dx, dy + r],
    [end + dx, dy - r],
  ]);
  const kerbe = biom === "eis" ? 1 + (nr % 3) : 0.28;
  flaeche(
    g,
    m.decke,
    [
      [dx, -r + kerbe],
      [dx + kerbe, -r],
      [l + dx - 0.3, -r],
      [l + dx, r - 0.3],
      [l + dx - kerbe, r],
      [dx + 0.3, r],
    ].map(([u, v]): Ecke => [u, v + dy]),
  );
  strich(g, m.licht, 0.56, [dx + kerbe, dy - r + 0.18], [l + dx - 0.7, dy - r + 0.18]);
  strich(g, m.innen, 0.48, [dx + 0.1, dy - r + kerbe], [dx + 0.1, dy + r - 0.24]);
  naehte(g, b, biom, [dx, dy]);
  besatz(g, b, biom);
  g.restore();
}

function schranke(g: Stift, b: Block) {
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.a);
  strich(g, "rgba(41,35,49,0.28)", 3.2, [0, 1.8], [b.laenge, 1.8]);
  strich(g, "#292331", 3.2, [0, -1], [b.laenge, -1]);
  for (let u = 0; u < b.laenge - 0.5; u += 4.5) {
    const end = Math.min(b.laenge, u + 2.4);
    strich(g, Math.floor(u / 4.5) % 2 === 0 ? "#ffcf61" : "#f6eedd", 1.7, [u, -1], [end, -1]);
  }
  g.restore();
}

export function wandbild(g: Stift, waende: Wand[], biom: Biom, korridor?: Korridor) {
  const bloecke: Block[] = [];
  const startTore: Wand[] = [];
  for (const w of waende) {
    const { von, bis, torfluegel, starttor } = w;
    if (torfluegel) continue;
    if (starttor) {
      startTore.push(w);
      continue;
    }
    const dx = bis.x - von.x,
      dy = bis.y - von.y,
      l = Math.hypot(dx, dy);
    if (!l) continue;
    const anzahl = Math.ceil(l / material[biom].laenge),
      a = Math.atan2(dy, dx);
    for (let i = 0; i < anzahl; i++)
      bloecke.push({
        x: von.x + (dx * i) / anzahl,
        y: von.y + (dy * i) / anzahl,
        a,
        laenge: l / anzahl,
        nr: i,
      });
  }
  bloecke.sort((a, b) => a.y + 0.5 * a.laenge * Math.sin(a.a) - b.y - 0.5 * b.laenge * Math.sin(b.a));
  for (const b of bloecke) {
    const mx = b.x + 0.5 * b.laenge * Math.cos(b.a),
      my = b.y + 0.5 * b.laenge * Math.sin(b.a);
    if (kreuztWand(korridor, mx, my)) schranke(g, b);
    else zeichnetBlock(g, b, biom);
  }
  for (const w of startTore) startTor(g, w.von, w.bis);
}
