import { anlaufwagen, aufAnfahrt } from "./anlaufwagen";
import { ersatz } from "./ersatzbild";
import { woodImage } from "./holzbild";
import type { Holztransport } from "./holztransport";
import { ferryImage } from "./faehrbild";
import type { Pendelsteg } from "./pendelsteg";
import { bowImage, type Eisbrecher } from "./eisbrecher";
import type { Sandgrube } from "./sandgrube";
import { Tierleben } from "./tierleben";
import { rampImage, tipperImage } from "./rampenbild";
import type { Buskeil } from "./buskeil";
import type { Blechspuren } from "./blechspuren";
import type Phaser from "phaser";
import { APRON, DETAIL, RAND, WIDTH, canvasHeight, fieldHeight, groundAngle } from "./bildraum";
import { ComicRenderer, yardFloor, type Model } from "./comic-renderer";
import type { ScrapHeap } from "./schrott";
import type { PickupZone } from "./abschlepper";

import { fixtures, scenery, type Course } from "./hofplan";
import type { SandTracks } from "./fahrspuren";

const scrapModels: Record<string, string> = {
  "schrott-tuer": "door",
  "schrott-wellblech": "sheet",
  "schrott-radkappe": "hub",
  "schrott-rohr": "pipe",
  "schrott-auftragsschild": "sign",
};

function movingModels(wear: Blechspuren, heaps: ScrapHeap[], zone: PickupZone, wildlife: Model) {
  const car = wear.car;
  const models: Model[] = [wildlife, ...wear.small.models];
  for (const heap of heaps) {
    heap.dust.forEachAlive((p) => {
      models.push({
        mesh: "dust",
        x: p.x,
        y: p.y,
        z: 2 + p.lifeT * 6,
        size: (1 - p.lifeT) * 2.1,
        angle: p.rotation,
      });
    }, heap);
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
  const lift = truck.visible ? zone.lift : 0;
  if (truck.visible) models.push({ mesh: "tow", x: truck.x, y: truck.y, size: 5.25, angle: Math.PI });
  if (zone.cable.visible)
    models.push({
      mesh: "wire",
      x: zone.cable.x,
      y: truck.y,
      z: 5 / 0.74,
      size: 1,
      angle: Math.atan2((zone.cable.y - car.y) / 0.78, car.x - zone.cable.x),
      stretch: Math.hypot(car.x - zone.cable.x, (car.y - zone.cable.y) / 0.78),
    });
  const body = {
    mesh: "car",
    x: car.x,
    y: car.y + lift,
    z: (lift + car.altitude) / 0.74,
    angle: groundAngle(car.rotation),
    size: 7.3 * (1 - 0.75 * car.sink),
  };
  const imHof = !!ersatz.zeichnen || !aufAnfahrt(car.x, car.y, fieldHeight(car.scene));
  const zuSehen = imHof && car.sink < 1;
  if (zuSehen) models.push(body);
  wear.models(body, models, zuSehen);
  // A stand-in also draws what moves through a city yard, which the comic layer leaves to the yard.
  if (ersatz.zeichnen) ersatz.fahrzeuge?.(models);
  return models;
}

function makeLayer(scene: Phaser.Scene, key: string, depth: number) {
  const width = (WIDTH + 2 * RAND) * DETAIL;
  const texture = scene.textures.createCanvas(key, width, canvasHeight(fieldHeight(scene)))!;
  const image = scene.add
    .image(-RAND, -APRON, key)
    .setOrigin(0)
    .setDepth(depth)
    .setScale(1 / DETAIL);
  function resize(height: number) {
    texture.setSize(width, canvasHeight(height));
    image.setTexture(texture.key).setOrigin(0);
    // Replace the previous frame, including vehicle pixels on the transparent outskirts.
    texture.context.globalCompositeOperation = "copy";
  }
  return { texture, image, resize };
}

type Yard = {
  course: () => Course;
  latch: Buskeil;
  pit: Sandgrube;
  ferry: Pendelsteg;
  wood: Holztransport;
  ship: Eisbrecher;
};

function worldView(
  scene: Phaser.Scene,
  renderer: ComicRenderer,
  collect: () => Model[],
  tracks: SandTracks,
  yard: Yard,
) {
  const world = makeLayer(scene, "comic-szene", 2.5);
  let oldCourse: Course | undefined;
  let fixed: Model[] = [],
    oldHeight = 0,
    previous = "";
  // A stand-in draws the models itself; the tyre tracks this layer would paint then show as their own image.
  function ersetzt() {
    const zeichnen = ersatz.zeichnen;
    world.image.setVisible(!zeichnen);
    tracks.image.setAlpha(zeichnen ? 1 : 0);
    zeichnen?.(collect());
    return !!zeichnen;
  }
  function draw() {
    if (ersetzt()) return;
    const h = fieldHeight(scene);
    const course = yard.course();
    const { bus, deck } = yard.latch;
    if (h !== oldHeight || course !== oldCourse) {
      world.resize(h);
      oldCourse = course;
      fixed = scenery(h, fixtures(h, course), course).filter((o) => !bus || o.mesh !== "bus");
      oldHeight = h;
      previous = "";
    }
    const actors = collect();
    if (yard.ferry.model.size) actors.push(yard.ferry.model);
    if (yard.ship.bow) actors.push(yard.ship.bow, yard.ship.line);
    if (bus && deck) actors.push(bus, deck);
    for (const model of yard.pit.models) if (model.size > 0) actors.push(model);
    actors.push(...yard.wood.models);
    const stamp =
      tracks.revision +
      "|" +
      actors.map((m) => [m.mesh, m.x, m.y, m.z, m.angle, m.size, m.stretch, m.pitch].join(",")).join("|");
    if (stamp === previous) return;
    previous = stamp;
    renderer.render(
      world.texture.context,
      h,
      [...fixed, ...actors],
      { ...yardFloor(course, h, deck ? "-yard" : ""), clipWidth: WIDTH },
      tracks,
    );
  }
  return {
    image: world.image,
    draw,
    invalidate: () => {
      oldHeight = 0;
    },
  };
}

function sceneMeshes(scene: Phaser.Scene) {
  const keys = [
    "comic-modelle",
    "kleinteile",
    "biom-modelle",
    "comic-blech",
    "wildtiere",
    "aussenhoefe",
    "faehrkai",
    "holztransport",
    "packeiskai",
  ];
  const libraries = keys.map((key) => scene.cache.binary.get(key) as ArrayBuffer | undefined);
  const ready = libraries.filter((lib): lib is ArrayBuffer => lib !== undefined && lib !== null);
  return ready.length === keys.length ? ready : undefined;
}

export function mountComic(
  wear: Blechspuren,
  heaps: ScrapHeap[],
  zone: PickupZone,
  tracks: SandTracks,
  yard: Yard,
) {
  const car = wear.car,
    scene = car.scene;
  anlaufwagen(scene, wear);
  const wildlife = new Tierleben(car, tracks);
  wildlife.place(yard.course());
  const fixtures = [
    woodImage(scene, yard.wood),
    bowImage(scene, yard.ship),
    ferryImage(scene, yard.ferry),
    rampImage(scene, yard.latch),
    tipperImage(scene, yard.pit),
  ];
  const renderer = new ComicRenderer();
  const libraries = sceneMeshes(scene);
  scene.game.canvas.dataset.renderer = "canvas";
  if (!renderer.gl || !libraries) return;
  const actors = () => movingModels(wear, heaps, zone, wildlife.model);
  const world = worldView(scene, renderer, actors, tracks, yard);
  const originals = [
    scene.children.getByName("sand") as Phaser.GameObjects.Image,

    ...fixtures,

    wildlife.fallback,
    car,
    zone.truck,
    wear.bar,
    wear.loose,
    wear.bush,
    zone.paint,
    zone.cable,
    tracks.image,
    ...heaps.flatMap((h) => [h.heap, h.dust]),
  ];
  function enabled(on: boolean) {
    originals.forEach((o) => o.setAlpha(on ? 0 : 1));
    world.image.setVisible(on);
    scene.game.canvas.dataset.renderer = on ? "comic-webgl" : "canvas";
  }
  function lost(e: Event) {
    e.preventDefault();
    scene.events.off("prerender", world.draw);
    enabled(false);
  }
  function restore() {
    renderer.load(...libraries!);
    world.invalidate();
    enabled(true);
    scene.events.on("prerender", world.draw);
  }
  bindContext(scene, renderer, lost, restore, world.draw);
}

function bindContext(
  scene: Phaser.Scene,
  renderer: ComicRenderer,
  lost: (e: Event) => void,
  restore: () => void,
  draw: () => void,
) {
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
