import type Phaser from "phaser";
import { WAGENFELD as FELD } from "./wagenlack";

type Stift = CanvasRenderingContext2D;
type Lage = { cos: number; sin: number };
type Ort = [number, number, number];
const BILDER = 64,
  DUNKEL = "#1c1820",
  BLANK = "#e9f4f0";

function ort(l: Lage, [x, y, z]: Ort): [number, number] {
  return [48 + 2 * (x * l.cos - y * l.sin), 48 + 2 * (-0.78 * (x * l.sin + y * l.cos) - 0.74 * z)];
}

function strich(g: Stift, l: Lage, punkte: Ort[], farbe: string, breite = 1.2) {
  g.strokeStyle = farbe;
  g.lineWidth = breite;
  g.beginPath();
  for (const p of punkte) g.lineTo(...ort(l, p));
  g.stroke();
}

function fleck(g: Stift, l: Lage, mitte: Ort, r: number, farbe: string) {
  const [x, y] = ort(l, mitte);
  g.fillStyle = farbe;
  g.beginPath();
  g.ellipse(x, y, r * 2, r * 1.5, 0, 0, 7);
  g.fill();
}

function delle(g: Stift, l: Lage, mitte: Ort, r: number) {
  fleck(g, l, mitte, r, "rgba(28,24,32,0.5)");
  fleck(g, l, [mitte[0], mitte[1], mitte[2] + 0.5], r * 0.55, "rgba(233,244,240,0.3)");
}

function biss(g: Stift, l: Lage, mitte: Ort, r: number) {
  g.globalCompositeOperation = "destination-out";
  fleck(g, l, mitte, r, "#000");
  g.globalCompositeOperation = "source-atop";
}

function tuerloch(g: Stift, l: Lage, y: number) {
  if (l.cos * y > -1.2) return;
  g.fillStyle = DUNKEL;
  g.beginPath();
  for (const p of [
    [-5.5, y, 4],
    [4, y, 4],
    [4, y, 9.4],
    [-5.5, y, 9.4],
  ] as Ort[])
    g.lineTo(...ort(l, p));
  g.fill();
  strich(
    g,
    l,
    [
      [-4, y, 5.2],
      [1.5, y, 5.2],
    ],
    "#7a4f3d",
    2.2,
  );
}

const stufen = [
  (g: Stift, l: Lage) => {
    strich(
      g,
      l,
      [
        [-5, -3, 13.4],
        [3, 1.5, 13.4],
      ],
      BLANK,
    );
    strich(
      g,
      l,
      [
        [-3, -4, 13.4],
        [4, 0, 13.4],
      ],
      BLANK,
      0.6,
    );
    delle(g, l, [11.5, 3, 9.2], 1.7);
  },
  (g: Stift, l: Lage) => {
    delle(g, l, [-2, 3, 13.5], 2);
    if (l.cos > 0.15) delle(g, l, [5, -8.4, 6.5], 1.9);
    if (l.cos < -0.15) delle(g, l, [-8, 8.4, 6.5], 1.9);
    strich(
      g,
      l,
      [
        [9, -5, 9.2],
        [14, -1, 9.2],
      ],
      BLANK,
      0.7,
    );
  },
  (g: Stift, l: Lage) => tuerloch(g, l, 8.4),
  (g: Stift, l: Lage) => {
    biss(g, l, [-16.5, 7, 9], 3);
    biss(g, l, [-16.5, -7, 9], 2.7);
    biss(g, l, [-17, 0, 11.5], 2.5);
    fleck(g, l, [-12, 0, 10.5], 3.6, "rgba(28,24,32,0.5)");
    strich(
      g,
      l,
      [
        [-14, -6, 10.5],
        [-11.5, -2, 10.5],
        [-13.5, 2, 10.5],
        [-11, 6, 10.5],
      ],
      BLANK,
      0.8,
    );
  },
  (g: Stift, l: Lage) => {
    tuerloch(g, l, -8.4);
    fleck(g, l, [12, 0, 9.4], 3.8, "rgba(22,18,26,0.55)");
    const riss: Ort = [5.5, 1, 12.4];
    for (const [x, y] of [
      [3, 4],
      [8, 3.5],
      [4, -3],
      [8.5, -2],
    ])
      strich(g, l, [riss, [x, y, 12.2]], "rgba(255,255,255,0.85)", 0.6);
  },
  (g: Stift, l: Lage) => {
    biss(g, l, [16, -7, 8], 3);
    biss(g, l, [15.5, 7.5, 8.5], 2.1);
    biss(g, l, [0, -8.6, 13], 1.7);
    g.fillStyle = "rgba(46,34,40,0.32)";
    g.fillRect(0, 0, 96, 96);
    strich(
      g,
      l,
      [
        [-9, 4, 13.5],
        [-2, 7, 12],
      ],
      BLANK,
      0.7,
    );
    delle(g, l, [3, -3, 13.5], 2.4);
  },
];

const merk = { basis: "", stufe: 0, key: "" };

function zeichnen(scene: Phaser.Scene, basis: string, stufe: number, key: string) {
  const quelle = scene.textures.get(basis).getSourceImage() as HTMLImageElement,
    canvas = document.createElement("canvas");
  canvas.width = quelle.width;
  canvas.height = quelle.height;
  const g = canvas.getContext("2d")!,
    spalten = Math.floor(canvas.width / FELD);
  g.drawImage(quelle, 0, 0);
  g.lineCap = g.lineJoin = "round";
  // A plain texture: a CanvasTexture would read the whole sheet back as a second copy of every pixel.
  const textur = scene.textures.addImage(key, canvas as unknown as HTMLImageElement)!;
  for (let i = 0; i < BILDER; i++) {
    const x = (i % spalten) * FELD,
      y = Math.floor(i / spalten) * FELD,
      a = (i * 2 * Math.PI) / BILDER;
    g.save();
    g.beginPath();
    g.rect(x, y, FELD, FELD);
    g.clip();
    g.translate(x, y);
    g.scale(FELD / 96, FELD / 96);
    g.globalCompositeOperation = "source-atop";
    for (const male of stufen.slice(0, stufe)) male(g, { cos: Math.cos(a), sin: Math.sin(a) });
    g.restore();
    textur.add(i, 0, x, y, FELD, FELD);
  }
}

export function schadenTextur(scene: Phaser.Scene, basis: string, stufe: number) {
  if (!stufe) return basis;
  if (merk.basis === basis && merk.stufe === stufe) return merk.key;
  const key = basis + "-s" + stufe;
  // One damaged sheet at a time: on a wide screen each is a 1536 px canvas.
  if (merk.key && scene.textures.exists(merk.key)) scene.textures.remove(merk.key);
  if (!scene.textures.exists(key)) zeichnen(scene, basis, stufe, key);
  Object.assign(merk, { basis, stufe, key });
  return key;
}
