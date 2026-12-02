import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { anlaufBoden, umlandMuster, zufall, type Rechteck } from "./anfahrtsbild-gelaende";
import { requisitenbild } from "./anfahrtsbild-requisiten";
import { wandbild, type Wand } from "./anfahrtsbild-wand";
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
  const x = Math.floor(Math.min(...punkte.map((p) => p.x))) - 128;
  const y = Math.floor(Math.min(...punkte.map((p) => p.y))) - 128;
  const w = Math.ceil(Math.max(...punkte.map((p) => p.x))) - x + 128;
  const h = Math.ceil(Math.max(...punkte.map((p) => p.y))) - y + 128;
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
  const weit = scene.add
    .tileSprite(r.x + r.w / 2, r.y + r.h / 2, 1024, 1024, muster.key)
    .setScale(4)
    .setTileScale(0.25)
    .setDepth(-3)
    .setName("anlauf-umland");
  const boden = landschaft(scene, r, "anlauf-boden", -1.5);
  anlaufBoden(boden.texture.context, r, bahn, muster.canvas, z);
  const atlas = scene.textures.get("anlaufrequisiten").getSourceImage() as HTMLImageElement;
  requisitenbild(boden.texture.context, atlas, r, { bahn, height, id }, z);
  boden.texture.context.clearRect(0, 0, 320, height);
  boden.texture.refresh();
  const mauer = landschaft(scene, r, "anlauf-waende", 2.7);
  wandbild(mauer.texture.context, waende, bahn.biom);
  mauer.texture.refresh();
  function abbauen() {
    scene.events.off("shutdown", abbauen);
    for (const obj of [boden, mauer]) {
      obj.image.destroy();
      scene.textures.remove(obj.texture.key);
    }
    weit.destroy();
    scene.textures.remove(muster.key);
    alt.delete(scene);
  }
  alt.set(scene, { id, height, abbauen });
  scene.events.once("shutdown", abbauen);
}
