import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { kaktus } from "./wuestenschmuck";
import { eis, stadt } from "./reihenbild-stadt";
import { ZELLE, ast, ball, type Stift } from "./reihenstift";

type Biom = Anlauf["biom"];
const GRUEN: [number, string][] = [
  [5.2, "#23382f"],
  [3.7, "#3f8058"],
];

const wueste = [
  (g: Stift) => kaktus(g, 10, 20, 13, zufall("reihe")),
  (g: Stift) => {
    ast(
      g,
      [
        [10, 19.5],
        [10, 17.5],
      ],
      GRUEN,
    );
    ball(g, [10, 16.8, 1.7], "#b9d58e", "#23382f", 0.55);
  },
  (g: Stift) =>
    ast(
      g,
      [
        [6, 18],
        [6, 13],
        [11, 13],
      ],
      GRUEN,
    ),
  (g: Stift) =>
    ast(
      g,
      [
        [7, 17],
        [13, 15],
      ],
      GRUEN,
    ),
];

function blatt(g: Stift, [x, y]: number[], a: number, l: number, farbe: string) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = farbe;
  g.strokeStyle = "#1f4a33";
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(l * 0.5, -2.6, l, 0);
  g.quadraticCurveTo(l * 0.5, 2.2, 0, 0);
  g.fill();
  g.stroke();
  ast(
    g,
    [
      [0.6, 0],
      [l - 0.8, 0],
    ],
    [[0.5, "#a6d67c"]],
  );
  g.restore();
}

const dschungel = [
  (g: Stift) => {
    ast(
      g,
      [
        [10, 20],
        [10.4, 10],
      ],
      [
        [3.4, "#1f4a33"],
        [2.1, "#86a445"],
      ],
    );
    for (const [a, l, farbe] of [
      [-2.6, 8, "#2f7a48"],
      [-0.55, 8.5, "#3f9a52"],
      [-1.9, 9, "#57b25e"],
      [-1.2, 9.5, "#3f9a52"],
      [0.25, 7, "#2f7a48"],
      [-3.35, 7, "#57b25e"],
    ] as const)
      blatt(g, [10.4, 10.5], a, l, farbe);
  },
  (g: Stift) => {
    ast(
      g,
      [
        [10, 20],
        [10.2, 16.5],
      ],
      [
        [3.4, "#1f4a33"],
        [2.1, "#86a445"],
      ],
    );
    blatt(g, [10.4, 17], 0.5, 6.5, "#2f7a48");
  },
  (g: Stift) => blatt(g, [5, 16], -0.3, 10, "#3f9a52"),
  (g: Stift) => blatt(g, [5, 15], 0.35, 9, "#57b25e"),
];

const bilder = { wueste, dschungel, eis, stadt };

export function reihenTextur(scene: Phaser.Scene, biom: Biom) {
  const key = "kaputtreihe-" + biom;
  if (scene.textures.exists(key)) return key;
  const { breit, hoch, pixel } = ZELLE;
  const texture = scene.textures.createCanvas(key, 4 * breit * pixel, hoch * pixel)!;
  const g = texture.context;
  for (const [i, zeichne] of bilder[biom].entries()) {
    g.setTransform(pixel, 0, 0, pixel, i * breit * pixel, 0);
    zeichne(g);
    texture.add(i, 0, i * breit * pixel, 0, breit * pixel, hoch * pixel);
  }
  texture.refresh();
  return key;
}
