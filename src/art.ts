import type Phaser from "phaser";

const car = [
  "   xxxx         xxxx    ",
  "   tttt         tttt    ",
  " xrrrrrrrrrrrrrraaaax   ",
  "xroooooowwweewaaaalllx  ",
  "xrooottowwweewaaaalhlx  ",
  "xrooottoeeeeeweeaalllx  ",
  "xrooooooeeeeewaaappppx  ",
  "xrooottoeeeeewaaappppx  ",
  "xrooottowwweewaaaalllx  ",
  "xroooooowwweewaaaalhlx  ",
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
  h: "#fff2ab",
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
  // An old corrugated boundary and its shadow across the top of the yard.
  ctx.fillStyle = "#9f7757";
  ctx.fillRect(0, 0, 320, 12);
  for (let x = -3; x < 320; x += 27) {
    const y = rand(4);
    ctx.fillStyle = ["#855b49", "#91644b", "#787464"][rand(3)];
    ctx.fillRect(x, y, 26, 6);
    ctx.fillStyle = "#665748";
    ctx.fillRect(x, y + 5, 26, 2);
    ctx.fillStyle = "#b1906b";
    for (let n = 2; n < 26; n += 4) ctx.fillRect(x + n, y, 1, 4);
  }
}

export function makeArt(scene: Phaser.Scene) {
  const sand = scene.textures.createCanvas("hof", 320, 360)!;
  drawYard(sand.context);
  sand.refresh();
  const texture = scene.textures.createCanvas("kombi", 26, 16)!;
  const ctx = texture.context;
  ctx.fillStyle = "#8d694f";
  ctx.fillRect(3, 5, 21, 9);
  for (let y = 0; y < car.length; y++) {
    for (let x = 0; x < car[y].length; x++) {
      const colour = paint[car[y][x]];
      if (colour) {
        ctx.fillStyle = colour;
        ctx.fillRect(x, y + 1, 1, 1);
      }
    }
  }
  texture.refresh();
  return sand;
}
