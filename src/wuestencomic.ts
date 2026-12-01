import type Phaser from "phaser";
import { APRON, DETAIL, WIDTH, canvasHeight, fieldHeight } from "./bildraum";
import { ComicRenderer, type Model } from "./comic-renderer";
import type { ScrapHeap } from "./schrott";
import type { PickupZone } from "./abschlepper";

function scenery(height: number): Model[] {
  const edges: Model[] = [];
  for (const x of [0, WIDTH]) {
    for (let y = 33; y < height - 23; y += 42) edges.push({ mesh: "edge", x, y, size: 4.7 });
  }
  return [
    ...edges,
    { mesh: "fence", x: -3, y: -23, size: 6.5, angle: 0.02 },
    { mesh: "fence", x: 107, y: -25, size: 6.1, angle: -0.05 },
    { mesh: "fence", x: 225, y: -22, size: 6.5, angle: 0.04 },
    { mesh: "rocks", x: 8, y: -32, size: 10.1 },
    { mesh: "rocks", x: 91, y: -25, size: 8.7, angle: -0.56 },
    { mesh: "rocks", x: 271, y: -32, size: 10, angle: 1.04 },

    { mesh: "shed", x: 41, y: -3, size: 7, angle: -0.1 },
    { mesh: "tyres", x: 72, y: -2, size: 5.3 },
    { mesh: "barrels", x: 16, y: -3, size: 5.5 },
    { mesh: "bus", x: 127, y: -4, size: 6.4, angle: -0.16 },
    { mesh: "crane", x: 210, y: -4, size: 6.5, angle: -0.09 },
    { mesh: "rocks", x: 181, y: -12, size: 7.3 },
    { mesh: "tyres", x: 263, y: -6, size: 6.4 },
    { mesh: "barrels", x: 290, y: 1, size: 4.9 },
    { mesh: "rocks", x: 311, y: -13, size: 9.4 },
    { mesh: "rail", x: 0, y: 10, size: 6 },
    { mesh: "rocks", x: 54, y: height + 3, size: 6.1 },
    { mesh: "tyres", x: 222, y: height + 2, size: 5.3, angle: 0.24 },
    { mesh: "rocks", x: 305, y: height + 3, size: 5.2 },
  ];
}

const scrapModels: Record<string, string> = {
  "schrott-tuer": "door",
  "schrott-wellblech": "sheet",
  "schrott-radkappe": "hub",
  "schrott-rohr": "pipe",
  "schrott-auftragsschild": "sign",
};

function groundAngle(a: number) {
  return Math.atan2(-Math.sin(a) / 0.78, Math.cos(a));
}

function movingModels(car: Phaser.GameObjects.Container, heaps: ScrapHeap[], zone: PickupZone) {
  const models: Model[] = [];
  for (const heap of heaps) {
    for (const bit of heap.bits)
      models.push({
        mesh: scrapModels[bit.artKey],
        x: heap.heap.x + bit.x,
        y: heap.heap.y + bit.y,
        angle: groundAngle(bit.rotation),
        size: 6,
      });
  }
  const truck = zone.truck;
  const lift = truck.visible ? Math.max(0, truck.y - car.y) : 0;
  if (truck.visible) models.push({ mesh: "tow", x: truck.x, y: truck.y, size: 5.25 });
  models.push({
    mesh: "car",
    x: car.x,
    y: car.y + lift,
    z: lift / 0.74,
    angle: groundAngle(car.rotation),
    size: 5.8,
  });
  return models;
}

function makeLayer(scene: Phaser.Scene, key: string, depth: number) {
  const texture = scene.textures.createCanvas(key, WIDTH * DETAIL, canvasHeight(fieldHeight(scene)))!;
  const image = scene.add
    .image(0, -APRON, key)
    .setOrigin(0)
    .setDepth(depth)
    .setScale(1 / DETAIL);
  return { texture, image };
}

function drawScenery(
  renderer: ComicRenderer,
  height: number,
  backdrop: ReturnType<typeof makeLayer>,
  actors: ReturnType<typeof makeLayer>,
) {
  for (const { texture, image } of [backdrop, actors]) {
    texture.setSize(WIDTH * DETAIL, canvasHeight(height));
    image.setTexture(texture.key).setOrigin(0);
  }
  renderer.render(backdrop.texture.context, height, scenery(height), {
    mesh: "ground" + height,
    x: 0,
    y: 0,
    size: 6,
  });
}

export function mountComic(
  scene: Phaser.Scene,
  car: Phaser.GameObjects.Container,
  heaps: ScrapHeap[],
  zone: PickupZone,
) {
  const renderer = new ComicRenderer();
  const data = scene.cache.binary.get("comic-modelle");
  scene.game.canvas.dataset.renderer = "canvas";
  if (!renderer.gl || !data) return;
  const backdrop = makeLayer(scene, "comic-hof", -0.75),
    actors = makeLayer(scene, "comic-fahrzeuge", 2.5);
  const oldGround = scene.children.getByName("sand") as Phaser.GameObjects.Image;
  const oldLine = scene.children.getByName("auslinie") as Phaser.GameObjects.Image;
  const originals = [oldGround, oldLine, car, zone.truck, ...heaps.map((h) => h.heap)];
  const enabled = (value: boolean) => {
    originals.forEach((o) => o.setAlpha(value ? 0 : 1));
    backdrop.image.setVisible(value);
    actors.image.setVisible(value);
    scene.game.canvas.dataset.renderer = value ? "comic-webgl" : "canvas";
  };
  let previousHeight = 0,
    previous = "";
  function draw() {
    const height = fieldHeight(scene);
    if (height !== previousHeight) {
      drawScenery(renderer, height, backdrop, actors);
      previousHeight = height;
      previous = "";
    }
    const models = movingModels(car, heaps, zone);
    const stamp = models.map((m) => [m.mesh, m.x, m.y, m.z, m.angle].join(",")).join("|");
    if (stamp === previous) return;
    previous = stamp;
    renderer.render(actors.texture.context, height, models);
  }
  function lost(e: Event) {
    e.preventDefault();
    scene.events.off("prerender", draw);
    enabled(false);
  }
  function restore() {
    renderer.load(data);
    previousHeight = 0;
    enabled(true);
    scene.events.on("prerender", draw);
  }
  renderer.canvas.addEventListener("webglcontextlost", lost);
  renderer.canvas.addEventListener("webglcontextrestored", restore);
  restore();
  scene.events.once("shutdown", () => {
    scene.events.off("prerender", draw);
    renderer.canvas.removeEventListener("webglcontextlost", lost);
    renderer.canvas.removeEventListener("webglcontextrestored", restore);
    renderer.destroy();
  });
}
