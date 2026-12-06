import type Phaser from "phaser";
import { TINTE, ast, ball, type Stift } from "./reihenstift";

// 6 px a unit, like the rows of breakables: a rendered stand-in (`nachtton.ts`) fills the same frames.
export const TIERPIXEL = 6;
const FELD = 16,
  SPALTEN = 11;
const HAUT: [number, string][] = [
  [2.9, TINTE],
  [1.7, "#a3a05a"],
];

function echse(g: Stift, schwung: number) {
  for (const [x, vor] of [
    [5.5, -1],
    [10, 1],
  ])
    ast(
      g,
      [
        [x + vor, 5.6 + schwung],
        [x, 8.3],
        [x - vor, 11 - schwung],
      ],
      [[0.9, TINTE]],
    );
  ast(
    g,
    [
      [1, 9 + 1.6 * schwung],
      [4, 8.3 - schwung],
      [8, 8.3 + 0.6 * schwung],
      [12, 8.2],
    ],
    HAUT,
  );
  ball(g, [12.9, 8.2, 1.3], "#a3a05a");
}

function hase(g: Stift, sprung: boolean) {
  const [kx, ky] = sprung ? [12, 7.4] : [10.6, 7.4];
  ball(g, sprung ? [7.6, 9, 4.2] : [7.8, 10, 3.2], "#f4fbfb", "#3d5a6c", sprung ? 0.5 : 0.82);
  ball(g, sprung ? [3.4, 8.6, 1] : [4.9, 10.4, 1.1], "#ffffff", "#3d5a6c");
  for (const dx of [-0.5, 0.5])
    ast(
      g,
      [
        [kx + dx, ky - 1],
        [kx + dx - (sprung ? 3.4 : 0.9), ky - (sprung ? 2.6 : 4.6)],
      ],
      [
        [1.7, "#3d5a6c"],
        [0.9, "#f4fbfb"],
      ],
    );
  ball(g, [kx, ky, 1.8], "#f4fbfb", "#3d5a6c");
  ball(g, [kx + 0.8, ky - 0.2, 0.3], TINTE, "transparent");
}

function taube(g: Stift, pickt: boolean) {
  ast(
    g,
    [
      [5.4, 10.4],
      [3, 11.2],
    ],
    [
      [1.9, TINTE],
      [1, "#8f97ad"],
    ],
  );
  ball(g, [7.8, 10, 2.7], "#aeb5c8", TINTE, 0.75);
  ball(g, pickt ? [10.6, 10.9, 1.25] : [10.2, 7.9, 1.25], "#aeb5c8");
  const [sx, sy] = pickt ? [11.6, 11.8] : [11.4, 8.1];
  ast(
    g,
    [
      [sx, sy],
      [sx + 1.1, sy + 0.4],
    ],
    [[0.9, "#e9a13b"]],
  );
}

function fluegel(g: Stift, weite: number, farbe: string) {
  const pfeil = 1.2;
  g.fillStyle = farbe;
  g.strokeStyle = TINTE;
  g.lineWidth = 0.7;
  g.lineJoin = "round";
  g.beginPath();
  for (const [x, y] of [
    [10.6, 8],
    [8.4, 8 - weite],
    [6.2 - pfeil, 8 - weite * 0.9],
    [7, 8],
  ])
    g.lineTo(x, y);
  for (const [x, y] of [
    [6.2 - pfeil, 8 + weite * 0.9],
    [8.4, 8 + weite],
  ])
    g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.stroke();
}

function vogel(g: Stift, weite: number, farbe: string) {
  fluegel(g, weite, farbe);
  ast(
    g,
    [
      [4.4, 8],
      [11.4, 8],
    ],
    [
      [2.5, TINTE],
      [1.5, farbe],
    ],
  );
  ast(
    g,
    [
      [11.9, 8],
      [12.9, 8],
    ],
    [[1, "#e9a13b"]],
  );
}

function falter(g: Stift, weite: number, farbe: string) {
  for (const seite of [-1, 1]) {
    ball(g, [8.7, 8 + seite * weite, 2.1], farbe, TINTE, weite / 2.1);
    ball(g, [6.9, 8 + seite * weite * 0.8, 1.5], farbe, TINTE, weite / 2.4);
  }
  ast(
    g,
    [
      [6.2, 8],
      [9.8, 8],
    ],
    [[1, TINTE]],
  );
}

function ballen(g: Stift) {
  g.strokeStyle = "#7a5a3a";
  g.lineWidth = 0.7;
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.ellipse(8, 8, 5, 1.6 + (i % 3) * 1.4, (i * Math.PI) / 9, 0, 7);
    g.stroke();
  }
  ast(
    g,
    [
      [4.5, 6],
      [11, 10.5],
    ],
    [[0.8, "#b08a55"]],
  );
}

function zeitung(g: Stift) {
  g.fillStyle = "#e8e4d6";
  g.strokeStyle = TINTE;
  g.lineWidth = 0.7;
  g.beginPath();
  for (const [x, y] of [
    [3.5, 6],
    [11.5, 5],
    [12.5, 10],
    [4.5, 11.2],
  ])
    g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.stroke();
  for (const y of [7, 8.4, 9.8])
    ast(
      g,
      [
        [5.4, y],
        [10.8, y - 0.6],
      ],
      [[0.5, "#8a8794"]],
    );
}

type Bild = [string, (g: Stift) => void];
const FLIEGER = [
  ["geier", "#8a6a55"],
  ["ara", "#e8503f"],
  ["moewe", "#f2f3f7"],
  ["fleder", "#4a4560"],
  ["taubenflug", "#aeb5c8"],
];
const FALTER = [
  ["blaufalter", "#62b8ff"],
  ["goldfalter", "#ffb347"],
];
const bilder: Bild[] = [
  ["echse0", (g) => echse(g, 1)],
  ["echse1", (g) => echse(g, -1)],
  ["hase0", (g) => hase(g, false)],
  ["hase1", (g) => hase(g, true)],
  ["taube0", (g) => taube(g, false)],
  ["taube1", (g) => taube(g, true)],
  ...FLIEGER.flatMap(([name, farbe]): Bild[] => [
    [name + "0", (g) => vogel(g, 6.6, farbe)],
    [name + "1", (g) => vogel(g, 4.2, farbe)],
  ]),
  ...FALTER.flatMap(([name, farbe]): Bild[] => [
    [name + "0", (g) => falter(g, 2.1, farbe)],
    [name + "1", (g) => falter(g, 0.9, farbe)],
  ]),
  ["ballen0", ballen],
  ["zeitung0", zeitung],
];

export function tierTextur(scene: Phaser.Scene) {
  const key = "kleintiere";
  if (scene.textures.exists(key)) return key;
  const seite = FELD * TIERPIXEL,
    flaeche = scene.textures.createCanvas(key, seite * SPALTEN, seite * Math.ceil(bilder.length / SPALTEN))!;
  for (const [i, [name, male]] of bilder.entries()) {
    const x = (i % SPALTEN) * seite,
      y = Math.floor(i / SPALTEN) * seite;
    flaeche.context.setTransform(TIERPIXEL, 0, 0, TIERPIXEL, x, y);
    male(flaeche.context);
    flaeche.add(name, 0, x, y, seite, seite);
  }
  flaeche.refresh();
  return key;
}
