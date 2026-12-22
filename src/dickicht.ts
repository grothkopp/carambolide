import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { korridor, schneise } from "./abrissplan";
import { segAbstand } from "./abzweig";

const PIXEL = 2,
  FELD = 5,
  RAND = 8,
  SPUR = 13;
const STOFF = {
  dschungel: { lagen: ["#17382a", "#2a6c42", "#4ea458"], tupfer: ["#f2c14e", "#e9566b"], fetzen: "#4ea458" },
  eis: { lagen: ["#8fb6c6", "#dcedf2", "#ffffff"], tupfer: ["#b7d9e6", "#b7d9e6"], fetzen: "#f4fbfb" },
};
type Stoff = (typeof STOFF)[keyof typeof STOFF];
type Klecks = { x: number; y: number; r: number };
type Punkt = { x: number; y: number };

// On a painted ice map (`nachtrender.ts`, light `tag`) the snow is a drift heaped from rendered mounds in that
// map's light, each with its shadow (`eishuegel`: four of them in a row, `figuren.py schnee`), far ones first. On a
// painted jungle map (light `dschungel`) the thicket is heaped the same way from four bushes (`dschungelbusch`,
// `figuren.py busch`, painted over like the map).
const HUEGEL = { zahl: 4, radius: 6, feld: 24, fuss: [0.4, 0.62] };
function huegel(
  g: CanvasRenderingContext2D,
  kleckse: Klecks[],
  bild: CanvasImageSource & { height: number },
) {
  for (const [i, k] of [...kleckse].sort((a, b) => a.y - b.y).entries()) {
    const seite = (HUEGEL.feld * k.r * 1.15) / HUEGEL.radius;
    g.drawImage(
      bild,
      (i % HUEGEL.zahl) * bild.height,
      0,
      bild.height,
      bild.height,
      k.x - HUEGEL.fuss[0] * seite,
      k.y - HUEGEL.fuss[1] * seite,
      seite,
      seite,
    );
  }
}

export class Dickicht {
  readonly image: Phaser.GameObjects.Image;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly fetzen: Phaser.GameObjects.Particles.ParticleEmitter;
  private feld = new Uint8Array(0);
  private spalten = 0;
  private links = 0;
  private oben = 0;
  private drin = false;
  private ruhe = 0;
  // Reused at every step: the step's ends and the middle of the cell at hand.
  private readonly von = { x: 0, y: 0 };
  private readonly bis = { x: 0, y: 0 };
  private readonly mitte = { x: 0, y: 0 };
  // What `place` heaped up, for painting it once more in the light of a rendered picture.
  private haufen?: { kleckse: Klecks[]; stoff: Stoff; rand: Punkt[]; voll: number };
  constructor(scene: Phaser.Scene) {
    this.texture = scene.textures.createCanvas("dickicht", 2, 2)!;
    this.image = scene.add.image(0, 0, "dickicht").setOrigin(0).setDepth(-0.4).setName("dickicht");
    for (const [biom, stoff] of Object.entries(STOFF)) {
      const blatt = scene.textures.createCanvas("fetzen-" + biom, 8, 5)!;
      blatt.context.fillStyle = stoff.fetzen;
      blatt.context.ellipse(4, 2.5, 4, 2.5, 0, 0, Math.PI * 2);
      blatt.context.fill();
      blatt.refresh();
    }
    this.fetzen = scene.add
      .particles(0, 0, "fetzen-eis", {
        emitting: false,
        maxParticles: 70,
        lifespan: { min: 320, max: 620 },
        speed: { min: 18, max: 62 },
        scale: { start: 0.55, end: 0.2 },
        alpha: { start: 1, end: 0.2 },
        rotate: { min: 0, max: 360 },
      })
      .setDepth(3.2);
    scene.events.on("renderlicht", this.beleuchten);
    scene.events.once("shutdown", () => scene.events.off("renderlicht", this.beleuchten));
  }

  // A rendered picture came or went: snow or thicket nothing has milled through yet is painted for its light.
  private beleuchten = (licht?: string) => {
    const h = this.haufen;
    if (!h || this.dicht !== h.voll) return;
    const bild =
      h.stoff === STOFF.eis && licht === "tag"
        ? "eishuegel"
        : h.stoff === STOFF.dschungel && licht === "dschungel"
          ? "dschungelbusch"
          : undefined;
    this.malen(h.kleckse, h.stoff, h.rand, zufall("dickicht"), bild);
  };

  get dicht() {
    return this.feld.reduce((summe, zelle) => summe + zelle, 0);
  }

  place(bahn: Anlauf) {
    const stationen = schneise(bahn);
    this.image.setVisible(stationen.length > 0);
    this.fetzen.killAll();
    this.feld = new Uint8Array(0);
    this.drin = false;
    this.haufen = undefined;
    if (bahn.biom !== "dschungel" && bahn.biom !== "eis") return;
    const stoff = STOFF[bahn.biom],
      z = zufall("dickicht" + bahn.punkte.length + bahn.breite),
      halb = bahn.breite / 2;
    const kleckse: Klecks[] = stationen.flatMap((s, i) => {
      const ende = Math.min(i, stationen.length - 1 - i) < 2 ? 0.55 : 1;
      return Array.from({ length: Math.ceil(bahn.breite / 6) }, (_, n) => {
        const quer = (n * 6 - halb + 3 + (z() - 0.5) * 4) * (z() < ende ? 1 : 0.2);
        const vor = (z() - 0.5) * 5;
        return { x: s.x + s.dx * vor - s.dy * quer, y: s.y + s.dy * vor + s.dx * quer, r: 4.6 + z() * 2.6 };
      });
    });
    this.links = Math.min(...kleckse.map((k) => k.x)) - RAND;
    this.oben = Math.min(...kleckse.map((k) => k.y)) - RAND;
    const breit = Math.max(...kleckse.map((k) => k.x)) + RAND - this.links,
      hoch = Math.max(...kleckse.map((k) => k.y)) + RAND - this.oben;
    this.spalten = Math.ceil(breit / FELD);
    this.feld = new Uint8Array(this.spalten * Math.ceil(hoch / FELD));
    this.texture.setSize(Math.ceil(breit * PIXEL), Math.ceil(hoch * PIXEL));
    this.image
      .setTexture("dickicht")
      .setOrigin(0)
      .setPosition(this.links, this.oben)
      .setScale(1 / PIXEL);
    this.fetzen.setTexture("fetzen-" + bahn.biom);
    const rand = korridor(bahn);
    this.malen(kleckse, stoff, rand, z);
    this.haufen = { kleckse, stoff, rand, voll: this.dicht };
  }

  // `bild`: the sheet of rendered mounds or bushes to heap it from, in a rendered picture's light.
  private malen(kleckse: Klecks[], stoff: Stoff, rand: Punkt[], z: () => number, bild?: string) {
    const g = this.texture.context;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.texture.width, this.texture.height);
    g.setTransform(PIXEL, 0, 0, PIXEL, -this.links * PIXEL, -this.oben * PIXEL);
    g.globalCompositeOperation = "source-over";
    g.save();
    g.beginPath();
    for (const p of rand) g.lineTo(p.x, p.y);
    g.clip();
    if (bild) huegel(g, kleckse, this.image.scene.textures.get(bild).getSourceImage() as HTMLImageElement);
    for (const [lage, farbe] of bild ? [] : stoff.lagen.entries()) {
      g.fillStyle = farbe;
      for (const k of kleckse) {
        g.beginPath();
        g.ellipse(
          k.x - lage * 0.9,
          k.y - lage * 1.3,
          k.r * (1 - lage * 0.27),
          k.r * (0.8 - lage * 0.24),
          0,
          0,
          7,
        );
        g.fill();
      }
    }
    for (const k of kleckse) {
      this.feld[this.zelle(k.x, k.y)] = 1;
      if (z() > 0.12 || bild) continue;
      g.fillStyle = stoff.tupfer[z() < 0.5 ? 0 : 1];
      g.beginPath();
      g.arc(k.x + 1, k.y - 2, 1, 0, 7);
      g.fill();
    }
    g.restore();
    g.lineCap = "round";
    g.lineWidth = SPUR;
    this.texture.refresh();
  }

  private zelle(x: number, y: number) {
    const spalte = Math.floor((x - this.links) / FELD),
      zeile = Math.floor((y - this.oben) / FELD);
    if (spalte < 0 || spalte >= this.spalten || zeile < 0) return this.feld.length;
    return zeile * this.spalten + spalte;
  }

  // Clears the cells whose middle lies under the drawn swath. Judged by the distance to the way, so the same way
  // clears the same cells wherever the steps along it fall.
  private lichten(x: number, y: number, toX: number, toY: number) {
    const halb = SPUR / 2,
      { von, bis, mitte } = this;
    von.x = x;
    von.y = y;
    bis.x = toX;
    bis.y = toY;
    let frisch = false;
    for (
      mitte.x = this.raster(Math.min(x, toX) - halb, this.links);
      mitte.x <= Math.max(x, toX) + halb;
      mitte.x += FELD
    )
      for (
        mitte.y = this.raster(Math.min(y, toY) - halb, this.oben);
        mitte.y <= Math.max(y, toY) + halb;
        mitte.y += FELD
      ) {
        const i = this.zelle(mitte.x, mitte.y);
        if (!this.feld[i] || segAbstand(mitte, von, bis) > halb) continue;
        this.feld[i] = 0;
        frisch = true;
      }
    return frisch;
  }

  // The middle of the cell a coordinate lies in.
  private raster(v: number, anfang: number) {
    return anfang + (Math.floor((v - anfang) / FELD) + 0.5) * FELD;
  }

  cross(x: number, y: number, toX: number, toY: number) {
    if (!this.feld.length) return false;
    const frisch = this.lichten(x, y, toX, toY);
    this.ruhe = frisch ? 0 : this.ruhe + Math.hypot(toX - x, toY - y);
    if (this.ruhe > 30) this.drin = false;
    if (!frisch) return false;
    const neu = !this.drin;
    this.drin = true;
    const g = this.texture.context;
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(toX, toY);
    g.stroke();
    this.texture.refresh();
    this.fetzen.emitParticleAt(toX, toY, 3);
    return neu;
  }
}
