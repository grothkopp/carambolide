import { TINTE, ast, ball, type Stift } from "./reihenstift";

function eimer(g: Stift, x: number, y: number) {
  g.fillStyle = "#b5553a";
  g.strokeStyle = TINTE;
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(x - 2.4, y);
  g.lineTo(x - 1.7, y - 3);
  g.lineTo(x + 1.7, y - 3);
  g.lineTo(x + 2.4, y);
  g.closePath();
  g.fill();
  g.stroke();
}

function kopf(g: Stift, x: number, y: number) {
  ball(g, [x, y, 2.7], "#f4fbfb", "#3d5a6c");
  ball(g, [x - 0.9, y - 0.5, 0.35], TINTE);
  ball(g, [x + 0.9, y - 0.5, 0.35], TINTE);
  ast(
    g,
    [
      [x, y + 0.4],
      [x + 3, y + 1],
    ],
    [[1.1, "#e9722e"]],
  );
  eimer(g, x, y - 2);
}

export const eis = [
  (g: Stift) => {
    ball(g, [10.6, 19.4, 5.4], "rgba(70,100,120,0.25)", "transparent", 0.4);
    ball(g, [10, 15.6, 4.6], "#f4fbfb", "#3d5a6c");
    ball(g, [10, 10, 3.5], "#f4fbfb", "#3d5a6c");
    ast(
      g,
      [
        [6.8, 9.6],
        [3.6, 7.4],
      ],
      [[0.8, "#5a4034"]],
    );
    ast(
      g,
      [
        [13.2, 9.6],
        [16.4, 7.8],
      ],
      [[0.8, "#5a4034"]],
    );
    kopf(g, 10, 5.6);
  },
  (g: Stift) => {
    ball(g, [10, 17.6, 5.3], "#e3f1f4", "#3d5a6c", 0.5);
    ball(g, [8.6, 16.6, 2.2], "#f4fbfb", "#3d5a6c", 0.7);
  },
  (g: Stift) => kopf(g, 9, 14),
  (g: Stift) => ball(g, [10, 14, 3.4], "#f4fbfb", "#3d5a6c"),
];

function rad(g: Stift, x: number, y: number) {
  ball(g, [x, y, 1.7], "#1b1d28", "#8d98ba");
  ball(g, [x, y, 0.5], "#8d98ba", "transparent");
}

const STAHL: [number, string][] = [
  [2.2, "#11131c"],
  [1.2, "#c9d2e6"],
];

export const stadt = [
  (g: Stift) => {
    ast(
      g,
      [
        [6, 18],
        [14, 18],
      ],
      [
        [3, "#11131c"],
        [1.9, "#b8e04a"],
      ],
    );
    ast(
      g,
      [
        [14, 18],
        [12.6, 6.5],
      ],
      STAHL,
    );
    ast(
      g,
      [
        [10.6, 6.5],
        [14.8, 6.5],
      ],
      [
        [2.2, "#11131c"],
        [1.1, "#ff8c42"],
      ],
    );
    rad(g, 5.6, 19.2);
    rad(g, 14.6, 19.2);
  },
  (g: Stift) => {
    ast(
      g,
      [
        [4, 19],
        [12, 18.4],
      ],
      [
        [3, "#11131c"],
        [1.9, "#b8e04a"],
      ],
    );
    ast(
      g,
      [
        [12, 18.4],
        [18, 16.4],
      ],
      STAHL,
    );
    rad(g, 3.6, 19.4);
  },
  (g: Stift) => rad(g, 10, 15),
  (g: Stift) =>
    ast(
      g,
      [
        [7, 15],
        [13, 14],
      ],
      [
        [2.2, "#11131c"],
        [1.1, "#ff8c42"],
      ],
    ),
];
