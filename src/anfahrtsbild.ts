import courses from "./bahnen.json" with { type: "json" };
import { wasserlauf } from "./wasserlauf";
import { fernwasser, flussbild } from "./flussbild";
import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { anlaufBoden, strassenStil, umlandMuster, zufall, type Rechteck } from "./anfahrtsbild-gelaende";
import { fernStrasse } from "./anfahrtsbild-marken";
import { requisitenbild } from "./anfahrtsbild-requisiten";
import { wandbild, type Wand } from "./anfahrtsbild-wand";
import { dschungelWelt, eisWelt } from "./naturwelt";
import { hofkulisse } from "./hofkulisse";
import { fernKorridor, korridorFuer } from "./stadtkorridor";
import { stadtWelt } from "./stadtwelt";
import { wuestenWelt } from "./wuestenwelt";
import requisiten from "./assets/anfahrtsbild-requisiten.webp";
import wagen from "./assets/anfahrtsbild-wagen.webp";

type Bild = { id: string; height: number; abbauen: () => void };
const alt = new WeakMap<Phaser.Scene, Bild>();

export function ladeAnfahrtsbild(loader: Phaser.Loader.LoaderPlugin) {
  loader.image("anlaufrequisiten", requisiten);
  loader.spritesheet("anlaufwagen", wagen, { frameWidth: 96, frameHeight: 96 });
}

function ausschnitt(waende: Wand[]): Rechteck {
  const punkte = waende.flatMap(({ von, bis }) => [von, bis]);
  const x = Math.floor(Math.min(...punkte.map((p) => p.x))) - 168;
  const y = Math.floor(Math.min(...punkte.map((p) => p.y))) - 210;
  const w = Math.ceil(Math.max(...punkte.map((p) => p.x))) - x + 168;
  const h = Math.ceil(Math.max(...punkte.map((p) => p.y))) - y + 168;
  return { x, y, w, h };
}

function landschaft(scene: Phaser.Scene, r: Rechteck, name: string, depth: number) {
  const scale = Math.min(2, 2048 / r.w, 2048 / r.h);
  const texture = scene.textures.createCanvas(name, Math.ceil(r.w * scale), Math.ceil(r.h * scale))!;
  const image = scene.add
    .image(r.x, r.y, name)
    .setOrigin(0)
    .setDepth(depth)
    .setScale(1 / scale)
    .setName(name);
  texture.context.setTransform(scale, 0, 0, scale, -r.x * scale, -r.y * scale);
  return { texture, image };
}

export function anfahrtsbild(scene: Phaser.Scene, id: string, height: number, bahn: Anlauf, waende: Wand[]) {
  const bisher = alt.get(scene);
  if (bisher?.id === id && bisher.height === height) return;
  bisher?.abbauen();
  const r = ausschnitt(waende),
    z = zufall(id);
  const muster = scene.textures.createCanvas("anlauf-kies", 256, 256)!;
  umlandMuster(muster.context, bahn.biom);
  muster.refresh();
  const cx = r.x + r.w / 2,
    cy = r.y + r.h / 2;
  const weit = scene.add
    .tileSprite(cx, cy, 4096, 4096, muster.key)
    .setTilePosition(cx - 2048, cy - 2048)
    .setDepth(-3)
    .setName("anlauf-umland");
  const lauf = wasserlauf(id, height, bahn),
    course = courses[id as keyof typeof courses],
    korridor = korridorFuer(course, height);
  const fluss = fernwasser(scene, bahn.biom, lauf);
  const park = { x: course.park[0], y: height * 0.6 + course.park[1] };
  const zufahrt = fernStrasse(scene, bahn, park, height, strassenStil(bahn, course));
  const trasse = fernKorridor(scene, korridor);
  const boden = landschaft(scene, r, "anlauf-boden", -1.5);
  const info = { bahn, height, id, lauf, torY: park.y, korridor };
  const wueste = bahn.biom === "wueste" ? wuestenWelt(boden.texture.context, r, info) : undefined;
  anlaufBoden(boden.texture.context, r, muster.canvas, { ...info, course, grund: wueste?.grund });
  flussbild(boden.texture.context, lauf, bahn.biom, r, z);
  const atlas = scene.textures.get("anlaufrequisiten").getSourceImage() as HTMLImageElement;
  requisitenbild(boden.texture.context, atlas, r, { ...info, sperren: wueste?.sperren }, z);
  wueste?.zeichnen();
  if (bahn.biom === "stadt") stadtWelt(boden.texture.context, r, info, z);
  else if (bahn.biom === "dschungel") dschungelWelt(boden.texture.context, r, info, z);
  else if (bahn.biom === "eis") eisWelt(boden.texture.context, r, info, z);
  boden.texture.refresh();
  const mauer = landschaft(scene, r, "anlauf-waende", 2.7);
  wandbild(mauer.texture.context, waende, { ...info, biom: bahn.biom });
  mauer.texture.refresh();
  // Between the ground and the live models, so a shed in the yard still stands in front of it.
  const kulisse = landschaft(scene, { x: -80, y: -112, w: 480, h: height + 162 }, "hof-kulisse", 2.4);
  hofkulisse(kulisse.texture.context, { ...info, biom: bahn.biom });
  kulisse.texture.refresh();
  function abbauen() {
    scene.events.off("shutdown", abbauen);
    for (const obj of [boden, mauer, kulisse]) {
      obj.image.destroy();
      scene.textures.remove(obj.texture.key);
    }
    fluss?.destroy();
    trasse?.destroy();
    zufahrt.destroy();
    weit.destroy();
    scene.textures.remove(muster.key);
    alt.delete(scene);
  }
  alt.set(scene, { id, height, abbauen });
  scene.events.once("shutdown", abbauen);
}
