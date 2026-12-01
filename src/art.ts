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
  // Weathered shoulders stop a sideways shot. The steel face along the north edge rebounds it.
  for (const edge of [0, 316]) {
    ctx.fillStyle = "#a17b58";
    ctx.fillRect(edge, 0, 4, 360);
    for (let y = 8; y < 360; y += 6) {
      ctx.fillStyle = "#8b6c52";
      ctx.fillRect(edge + rand(2), y, 2, 2);
    }
  }
  ctx.fillStyle = "#977354";
  ctx.fillRect(0, 0, 320, 13);
  ctx.fillStyle = "#514c42";
  ctx.fillRect(0, 1, 320, 9);
  ctx.fillStyle = "#afa99a";
  ctx.fillRect(0, 2, 320, 2);
  ctx.fillStyle = "#7d8174";
  ctx.fillRect(0, 4, 320, 3);
  ctx.fillStyle = "#cec7a8";
  ctx.fillRect(0, 7, 320, 1);
  for (let x = 6; x < 320; x += 24) {
    ctx.fillStyle = "#484940";
    ctx.fillRect(x, 1, 2, 9);
    ctx.fillStyle = "#f0c45f";
    ctx.fillRect(x + 4, 3, 3, 4);
    ctx.fillRect(x + 6, 3, 3, 2);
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
