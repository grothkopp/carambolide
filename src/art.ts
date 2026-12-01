import type Phaser from "phaser";
import { bakeRelief, surface } from "./relief";

const car = [
  "   xxxx         xxxx    ",
  "   tttt         tttt    ",
  " xrrrrrrrrrrrrrraaaax   ",
  "xroooooowwweewaaaalllx  ",
  "xrooottowwweewaaaahhhx  ",
  "xrooottoeeeeeweeaalllx  ",
  "xrooooooeeeeewaaappppx  ",
  "xrooottoeeeeewaaappppx  ",
  "xrooottowwweewaaaalllx  ",
  "xroooooowwweewaaaahhhx  ",
  " xrrrrrrrrrrrrrraaaax   ",
  "   tttt         tttt    ",
  "   xxxx         xxxx    ",
];
const paint: Record<string, string> = {
  x: "#352b2a",
  t: "#4e4340",
  r: "#934f37",
  o: "#b56647",
  w: "#496360",
  e: "#819f91",
  a: "#cfb782",
  l: "#ddce9b",
  h: "#fff4c2",
  p: "#b68e57",
};

function drawYard(ctx: CanvasRenderingContext2D) {
  let seed = 420;
  const rand = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * max);
  };
  ctx.fillStyle = "#ba926b";
  ctx.fillRect(0, 0, 320, 360);
  for (let i = 0; i < 1350; i++) {
    const x = rand(320),
      y = rand(360);
    ctx.fillStyle = i % 3 === 0 ? "#c39c73" : "#b48a65";
    ctx.fillRect(x, y, 1 + rand(5), 1);
  }
  ctx.fillStyle = "#ae8562";
  for (let x = 0; x < 320; x += 4) {
    const y = Math.round(36 + Math.sin(x / 73) * 17);
    ctx.fillRect(x, y, 2, 1);
    ctx.fillRect(x, y + 7, 2, 1);
  }
  // Weathered shoulders stop a sideways shot. The steel face along the north edge rebounds it.
  for (const edge of [0, 316]) {
    ctx.fillStyle = "#a17b58";
    ctx.fillRect(edge, 0, 4, 360);
    for (let y = 8; y < 360; y += 6) {
      ctx.fillStyle = "#8b6c52";
      ctx.fillRect(edge + rand(2), y, 2, 2);
    }
  }
  // The posts cast shadows into the yard; their feet and the bottom flange end on the rebound line.
  ctx.fillStyle = "#99764e";
  ctx.fillRect(0, 10, 320, 3);
  for (let x = 2; x < 320; x += 24) {
    ctx.fillRect(x + 3, 12, 4, 4);
    ctx.fillRect(x + 5, 16, 2, 1);
  }
  ctx.fillStyle = "#493e39";
  ctx.fillRect(0, 0, 320, 10);
  ctx.fillStyle = "#ac9d80";
  ctx.fillRect(0, 0, 320, 3);
  ctx.fillStyle = "#dbccb0";
  ctx.fillRect(0, 1, 320, 1);
  ctx.fillStyle = "#72695a";
  ctx.fillRect(0, 4, 320, 3);
  ctx.fillStyle = "#9e8065";
  ctx.fillRect(0, 8, 320, 1);
  for (let x = 2; x < 320; x += 24) {
    ctx.fillStyle = "#594638";
    ctx.fillRect(x, 0, 4, 10);
    ctx.fillStyle = "#e1bb74";
    ctx.fillRect(x, 0, 3, 2);
    ctx.fillStyle = "#9f6946";
    ctx.fillRect(x, 3, 2, 5);
    ctx.fillStyle = "#d9b359";
    ctx.fillRect(x + 7, 4, 4, 3);
    ctx.fillStyle = "#514540";
    ctx.fillRect(x + 7, 4, 1, 2);
    ctx.fillRect(x + 8, 5, 1, 2);
    ctx.fillStyle = "#cec1a8";
    ctx.fillRect(x + 18, 5, 1, 1);
  }
}

export function makeArt(scene: Phaser.Scene) {
  const sand = scene.textures.createCanvas("hof", 320, 360)!;
  drawYard(sand.context);
  sand.refresh();
  const line = scene.textures.createCanvas("auslinie", 320, 9)!;
  const edge = line.context;
  edge.fillStyle = "#976c52";
  edge.fillRect(0, 0, 320, 9);
  for (let x = 0; x < 320; x += 12) {
    edge.fillStyle = "#f0d7b4";
    edge.fillRect(x, 0, 7, 2);
    edge.fillStyle = "#ac7958";
    edge.fillRect(x + 4, 5, 3, 1);
  }
  line.refresh();
  const ctx = surface(26, 16);
  for (let y = 0; y < car.length; y++) {
    for (let x = 0; x < car[y].length; x++) {
      const colour = paint[car[y][x]];
      if (colour) {
        ctx.fillStyle = colour;
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
  }
  ctx.fillStyle = "#e9ab72";
  ctx.fillRect(3, 5, 4, 1);
  ctx.fillStyle = "#34474a";
  ctx.fillRect(8, 4, 2, 7);
  ctx.fillStyle = "#bad5c4";
  ctx.fillRect(9, 5, 1, 4);
  ctx.fillStyle = "#d37f4c";
  ctx.fillRect(11, 5, 4, 6);
  ctx.fillStyle = "#603d35";
  ctx.fillRect(11, 5, 4, 1);
  ctx.fillRect(11, 10, 4, 1);
  ctx.fillStyle = "#f3d9ae";
  ctx.fillRect(17, 7, 4, 2);
  bakeRelief(scene, "kombi", ctx, (x, y) => {
    if (y <= 2 || y >= 12) return 2;
    if (x >= 8 && x <= 15 && y >= 4 && y <= 10) return x === 15 ? 6 : 8;
    return x <= 1 || x >= 21 ? 3 : 4;
  });
}
