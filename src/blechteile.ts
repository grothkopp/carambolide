import type Phaser from "phaser";
import { LACKE, lackId } from "./lackiererei";
import { schaden } from "./wagenschaden";
import { DICHTE } from "./bildraum";
import { unterAbschlepper } from "./abschlepper";
import { BLECHSKALA, RICHTUNGEN, dampf, tagtextur } from "./blechtag";
import { sonne } from "./nachtfiguren";

type Stift = CanvasRenderingContext2D;
type Wagen = { x: number; y: number; rotation: number; altitude: number };
const TINTE = "#292331",
  K = DICHTE / 2,
  FELD = 48 * K;

function platte(g: Stift, farbe: string, ecken: number[][]) {
  g.fillStyle = farbe;
  g.beginPath();
  for (const [x, y] of ecken) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.stroke();
}

function tuer(g: Stift, lack: string) {
  platte(g, lack, [
    [-13, -7],
    [12, -8],
    [14, 7],
    [-12, 8],
  ]);
  platte(g, "#33485c", [
    [-9, -5],
    [8, -5.6],
    [9, 0],
    [-9, 0.5],
  ]);
  platte(g, "#d8d2c0", [
    [5, 3],
    [10, 3],
    [10, 5],
    [5, 5],
  ]);
}

const teile = [
  (g: Stift) => {
    for (const [r, farbe] of [
      [7, "#b9bcc4"],
      [4.4, "#7f8591"],
      [1.6, "#d9dce2"],
    ] as const) {
      g.fillStyle = farbe;
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.78, 0, 0, 7);
      g.fill();
      g.stroke();
    }
  },
  tuer,
  (g: Stift) => {
    platte(g, "#8b8f99", [
      [-15, -2.2],
      [12, -2.2],
      [12, 2.2],
      [-15, 2.2],
    ]);
    platte(g, "#a8553c", [
      [12, -3.2],
      [17, -3.2],
      [17, 3.2],
      [12, 3.2],
    ]);
  },
  tuer,
  (g: Stift, lack: string) => {
    platte(g, lack, [
      [-15, -9],
      [13, -8],
      [16, 6],
      [-13, 9],
    ]);
    g.beginPath();
    for (const [x, y] of [
      [-10, 3],
      [-3, -4],
      [2, 3],
      [9, -3],
    ])
      g.lineTo(x, y);
    g.stroke();
  },
];

function textur(scene: Phaser.Scene) {
  const key = "blechteile-" + lackId();
  if (scene.textures.exists(key)) return key;
  const lack = LACKE.find((l) => l.id === lackId())!.farbe.replace("#18d8c6", "#16b3a5");
  const flaeche = scene.textures.createCanvas(key, FELD * teile.length, FELD)!,
    g = flaeche.context;
  g.strokeStyle = TINTE;
  g.lineWidth = 1.6;
  g.lineJoin = "round";
  for (const [i, male] of teile.entries()) {
    g.setTransform(K, 0, 0, 0.82 * K, FELD * (i + 0.5), FELD / 2);
    male(g, lack);
    flaeche.add(i, 0, FELD * i, 0, FELD, FELD);
  }
  flaeche.refresh();
  return key;
}

export class Blechteile {
  readonly liegen: Phaser.GameObjects.Image[] = [];
  private readonly rauch: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly dampf: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly scene: Phaser.Scene;
  private truck?: Phaser.GameObjects.Image;
  // A rendered picture by day shows, under this sun: the parts take its light, and on the snow the smoke is steam.
  private tag?: ReturnType<typeof sonne>;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const qualm = scene.textures.createCanvas("qualm", 12, 12)!;
    qualm.context.fillStyle = "#4a4450";
    qualm.context.arc(6, 6, 6, 0, 7);
    qualm.context.fill();
    qualm.refresh();
    this.rauch = scene.add
      .particles(0, 0, "qualm", {
        emitting: false,
        frequency: 190,
        lifespan: { min: 700, max: 1100 },
        speedY: { min: -30, max: -16 },
        speedX: { min: -5, max: 9 },
        scale: { start: 0.2, end: 0.8 },
        alpha: { start: 0.5, end: 0 },
      })
      .setDepth(3.3);
    this.dampf = dampf(scene);
    scene.events.on("renderlicht", this.beleuchten);
    scene.events.once("shutdown", () => scene.events.off("renderlicht", this.beleuchten));
  }

  private beleuchten = (licht?: string) => {
    this.tag = sonne(licht);
    // Painted now, so a hard hit's frame does not pay for it.
    if (this.tag) tagtextur(this.scene, this.tag);
  };

  reset() {
    this.scene.tweens.killTweensOf(this.liegen);
    for (const teil of this.liegen) teil.destroy();
    this.liegen.length = 0;
    for (const rauch of [this.rauch, this.dampf]) {
      rauch.killAll();
      rauch.emitting = false;
    }
    if (this.tag) tagtextur(this.scene, this.tag);
  }

  drop(stufe: number, car: Wagen) {
    if (stufe < 2) return;
    const seite = stufe % 2 ? 1 : -1,
      dx = Math.cos(car.rotation),
      dy = Math.sin(car.rotation);
    const grad = (car.rotation * 180) / Math.PI,
      ziel = {
        x: car.x - dx * 9 - dy * seite * 15,
        y: car.y - dy * 9 + dx * seite * 15,
        duration: 460,
        ease: "Cubic.Out",
      };
    if (this.tag) {
      // An image's `z` draws nothing: here it carries the part's heading, which picks its frame.
      const feld = (stufe - 2) * RICHTUNGEN,
        bild = (z: number) => feld + (((Math.round(-z / 22.5) % RICHTUNGEN) + RICHTUNGEN) % RICHTUNGEN),
        teil = this.scene.add.image(car.x, car.y, tagtextur(this.scene, this.tag), bild(grad)).setDepth(2.7);
      teil.setScale(BLECHSKALA).setZ(grad);
      this.liegen.push(teil);
      this.scene.tweens.add({
        targets: teil,
        ...ziel,
        z: grad + seite * (60 + 25 * stufe),
        onUpdate: () => teil.setFrame(bild(teil.z)),
      });
      return;
    }
    const teil = this.scene.add
      .image(car.x, car.y, textur(this.scene), stufe - 2)
      .setScale(0.38 / K)
      .setDepth(2.7)
      .setFlipY(seite < 0);
    this.liegen.push(teil);
    this.scene.tweens.add({ targets: teil, ...ziel, angle: grad + seite * (60 + 25 * stufe) });
  }

  // The parts lie above the yard's 3D layer, which also draws the ground, the car and the tow truck: a part the car or
  // the truck stands on is hidden until it moves off, so both stay on top.
  zudecken(car: Wagen) {
    this.truck ??= this.scene.children.getByName("abschlepper") as Phaser.GameObjects.Image | undefined;
    const truck = this.truck,
      c = Math.cos(car.rotation),
      s = Math.sin(car.rotation);
    for (const teil of this.liegen) {
      const dx = teil.x - car.x,
        dy = teil.y - car.y,
        unterWagen = Math.abs(dx * c + dy * s) < 13 && Math.abs(dy * c - dx * s) < 7,
        unterLaster = !!truck && unterAbschlepper(truck, teil.x, teil.y);
      teil.setVisible(!unterWagen && !unterLaster);
    }
  }

  smoke(car: Wagen) {
    const hell = this.tag === "tag",
      rauch = hell ? this.dampf : this.rauch;
    (hell ? this.rauch : this.dampf).emitting = false;
    rauch.emitting = schaden.stufe >= 5;
    if (!rauch.emitting) return;
    rauch.setPosition(
      car.x + 11 * Math.cos(car.rotation),
      car.y + 11 * Math.sin(car.rotation) - car.altitude - 7,
    );
  }
}
