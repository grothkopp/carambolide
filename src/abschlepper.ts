import type Phaser from "phaser";

export const BED_HALF_WIDTH = 22;
export const BED_HALF_HEIGHT = 14;

export function addTowTruck(scene: Phaser.Scene) {
  const texture = scene.textures.createCanvas("abschlepper", 71, 38)!;
  const ctx = texture.context;
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  rect(4, 6, 65, 30, "#947353");
  for (const x of [10, 52]) {
    rect(x, 0, 10, 37, "#413b32");
    rect(x + 2, 1, 6, 35, "#595247");
  }
  rect(1, 2, 48, 33, "#484a42");
  rect(3, 5, 44, 27, "#747769");
  for (let x = 5; x < 46; x += 5) rect(x, 6, 1, 25, "#64695c");
  for (const y of [3, 32]) {
    rect(1, y, 48, 2, "#f5ca62");
    for (let x = 6; x < 47; x += 8) rect(x, y, 3, 2, "#66543b");
  }
  // Painted parking corners leave the gridded bed visible around the parked car.
  for (const x of [11, 37]) {
    for (const y of [10, 26]) {
      rect(x === 11 ? x : x - 4, y, 6, 1, "#f8df99");
      rect(x, y === 10 ? y : y - 3, 2, 4, "#f8df99");
    }
  }
  rect(49, 5, 19, 27, "#3e4541");
  rect(50, 6, 16, 25, "#c88e45");
  rect(51, 8, 8, 21, "#e1b061");
  rect(59, 8, 5, 21, "#38504f");
  rect(60, 9, 2, 18, "#799c90");
  rect(47, 7, 3, 23, "#57584c");
  rect(48, 9, 2, 5, "#f4ce63");
  rect(48, 23, 2, 5, "#f4ce63");
  rect(66, 8, 2, 4, "#ffebad");
  rect(66, 25, 2, 4, "#ffebad");
  texture.refresh();
  return scene.add.image(252, scene.scale.height * 0.6 - 40, "abschlepper").setDisplayOrigin(25, 18);
}
