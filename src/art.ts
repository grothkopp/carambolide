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

export function makeArt(scene: Phaser.Scene) {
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
