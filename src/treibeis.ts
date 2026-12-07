import type Phaser from "phaser";
import { zufall } from "./anfahrtsbild-gelaende";
import { imPolygon, type Wasserlauf } from "./wasserlauf";
import { welle } from "./flusswellen";

// Ice drifting down the river of a painted ice map (Stefan, 6 December 2026: let the river flow, as a layer of its
// own that moves slowly). The picture's water is still and clear; small plates of ice on a layer just above it are
// carried along between the banks, turn a little, and fade out under the road, the yard's decks and a hall that
// stands over the water. Between them faint streaks of light run with the current, a little faster than the ice,
// so the water itself reads as moving where no plate is in view. Under reduced motion all of it lies still.
// The jungle's river flows the same way (Stefan, 7 December 2026: it should flow slowly), with glints of the noon
// sun in place of the streaks and a few leaves in place of the plates (`art` "dschungel", objects `treibgut`); its
// streaks are soft broad waves (`flusswellen.ts`), sized to the river's width and slower than the ice's.
export type Treibart = "eis" | "dschungel";
const ANZAHL: Record<Treibart, [platten: number, striche: number]> = { eis: [64, 56], dschungel: [16, 120] },
  ARTEN = 8,
  STRICHE = 4,
  FELD = 40, // px of one plate's frame, at 4 px per unit
  TEMPO = 7, // units a second
  // How far from the middle a plate drifts, as a share of the half width: the rest is the banks' rim of ice.
  BREITE = 0.3;

type Feld = { x: number; y: number; w: number; h: number };
// `dreh`: how fast a plate turns; a streak has none and lies along the current instead.
type Scholle = {
  bild: Phaser.GameObjects.Image;
  s: number;
  quer: number;
  tempo: number;
  dreh: number;
  strich: boolean;
};

// A leaf afloat: a pointed oval in one of the forest's greens or a dead one's brown, a paler midrib, a soft shadow
// on the water to the lower right, where the noon sun throws the map's shadows.
function blaetter(g: CanvasRenderingContext2D, z: () => number) {
  const farben = ["#4f7d2a", "#6e9a34", "#8a7a2c", "#9a5c26", "#3f6a2e"];
  for (let n = 0; n < ARTEN; n++) {
    const lang = 3.5 + z() * 3,
      breit = lang * (0.36 + z() * 0.16),
      mx = FELD * (n + 0.5),
      my = FELD / 2,
      form = (dx: number, dy: number) => {
        g.beginPath();
        g.moveTo(mx - lang + dx, my + dy);
        g.quadraticCurveTo(mx + dx, my - breit * 1.4 + dy, mx + lang + dx, my + dy);
        g.quadraticCurveTo(mx + dx, my + breit * 1.4 + dy, mx - lang + dx, my + dy);
      };
    g.fillStyle = "rgba(20, 30, 10, 0.32)";
    form(0.9, 0.9);
    g.fill();
    g.fillStyle = farben[Math.floor(z() * farben.length)];
    form(0, 0);
    g.fill();
    g.strokeStyle = "rgba(236, 228, 160, 0.5)";
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(mx - lang * 0.9, my);
    g.lineTo(mx + lang * 0.85, my);
    g.stroke();
  }
}

// The plates, drawn once: an irregular slab, pale on top with a turquoise edge towards the viewer, over the glow
// of what lies under water. In the jungle leaves instead, and the streaks warm.
function textur(scene: Phaser.Scene, art: Treibart) {
  const name = art === "eis" ? "treibeis" : "treibgut";
  if (scene.textures.exists(name)) return name;
  const blatt = scene.textures.createCanvas(name, FELD * (ARTEN + STRICHE), FELD)!,
    g = blatt.context,
    z = zufall(name);
  if (art === "dschungel") blaetter(g, z);
  for (let n = 0; n < (art === "eis" ? ARTEN : 0); n++) {
    const ecken = 6 + Math.floor(z() * 4),
      radius = 4 + z() * 7,
      lang = 1 + z() * 0.7,
      form = Array.from({ length: ecken }, (_, i) => {
        const w = ((i + z() * 0.5) / ecken) * Math.PI * 2,
          r = radius * (0.72 + z() * 0.4);
        return [Math.cos(w) * r * lang, Math.sin(w) * r * 0.7];
      });
    const pfad = (dx: number, dy: number, k: number) => {
      g.beginPath();
      for (const [x, y] of form) g.lineTo(FELD * (n + 0.5) + x * k + dx, FELD / 2 + y * k + dy);
      g.closePath();
    };
    g.fillStyle = "rgba(64, 170, 178, 0.3)";
    pfad(0, 0.4, 1.3);
    g.fill();
    g.fillStyle = "#4ba3ad";
    pfad(0, 0.7, 1);
    g.fill();
    g.fillStyle = "#a3b8cf";
    pfad(0, 0, 1);
    g.fill();
    g.fillStyle = "rgba(228, 216, 210, 0.55)";
    pfad(-0.8, 0.5, 0.6);
    g.fill();
  }
  for (let n = 0; n < ARTEN; n++) blatt.add(n, 0, n * FELD, 0, FELD, FELD);
  // The streaks: two or three thin bright lines along the frame's x, each bent a little.
  g.lineCap = "round";
  for (let n = ARTEN; n < ARTEN + STRICHE; n++) {
    if (art === "dschungel") welle(g, z, FELD * n, FELD);
    for (let i = 0, zahl = art === "eis" ? 2 + Math.floor(z() * 2) : 0; i < zahl; i++) {
      const x = FELD * n + 5 + z() * 8,
        lang = 12 + z() * 14,
        y = FELD / 2 + (i - (zahl - 1) / 2) * (3 + z() * 3);
      g.strokeStyle = `rgba(${art === "eis" ? "176, 226, 232" : "255, 240, 196"}, ${(0.22 + z() * 0.2).toFixed(2)})`;
      g.lineWidth = 0.8 + z() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + lang / 2,
        y + (z() - 0.5) * 3,
        Math.min(FELD * (n + 1) - 3, x + lang),
        y + (z() - 0.5) * 1.5,
      );
      g.stroke();
    }
    blatt.add(n, 0, n * FELD, 0, FELD, FELD);
  }
  blatt.refresh();
  return name;
}

export class Treibeis {
  private readonly scene: Phaser.Scene;
  private readonly schollen: Scholle[] = [];
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly p = { x: 0, y: 0 };
  private lauf?: Wasserlauf;
  private dach: number[][] = [];
  private von = 0;
  private bis = 0;
  private zahl = 0;
  private platten = 0;
  private art: Treibart = "eis";

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.events.on("preupdate", this.treiben);
    scene.events.once("shutdown", () => scene.events.off("preupdate", this.treiben));
  }

  // The river's stations that lie on the picture (`feld`): the plates drift from the first to the last of them
  // and start over. `dach`: what covers the water on screen besides the river's own bridges.
  zeigen(lauf?: Wasserlauf, feld?: Feld, dach: number[][] = [], art: Treibart = "eis") {
    this.lauf = lauf;
    this.dach = dach;
    for (const s of this.schollen) s.bild.setVisible(false);
    if (!lauf || !feld) return;
    const n = lauf.ufer.length / 2,
      drin = (i: number) => {
        const a = lauf.ufer[i],
          b = lauf.ufer[2 * n - 1 - i],
          x = (a.x + b.x) / 2,
          y = (a.y + b.y) / 2;
        return x >= feld.x && x <= feld.x + feld.w && y >= feld.y && y <= feld.y + feld.h;
      },
      stationen = Array.from({ length: n }, (_, i) => i).filter(drin);
    if (stationen.length < 2) return void (this.lauf = undefined);
    this.von = stationen[0];
    this.bis = stationen.at(-1)!;
    const name = textur(this.scene, art),
      z = zufall(name + n);
    [this.platten, this.zahl, this.art] = [ANZAHL[art][0], ANZAHL[art][0] + ANZAHL[art][1], art];
    // The objects are made once per scene and per kind: a course of the other world hides them.
    for (const s of this.schollen.splice(0)) s.bild.destroy();
    for (let i = 0; i < this.zahl; i++) this.streuen(i, z, name);
    this.treiben(0, 0);
  }

  // One plate, or past them one streak, somewhere along the river.
  private streuen(i: number, z: () => number, name: string) {
    const strich = i >= this.platten,
      s = (this.schollen[i] ??= {
        // The streaks lie under the plates.
        bild: this.scene.add
          .image(0, 0, name, 0)
          .setDepth(strich ? -1.31 : -1.3)
          .setName(name),
        s: 0,
        quer: 0,
        tempo: 1,
        dreh: 0,
        strich,
      });
    s.s = this.von + z() * (this.bis - this.von);
    s.quer = (z() * 2 - 1) * BREITE;
    const wellig = strich && this.art === "dschungel";
    s.tempo = wellig ? 0.9 + z() * 0.4 : strich ? 1.5 + z() * 0.7 : 0.7 + z() * 0.6;
    s.dreh = strich ? 0 : (z() - 0.5) * 0.25;
    s.bild
      .setFrame(strich ? ARTEN + Math.floor(z() * STRICHE) : Math.floor(z() * ARTEN))
      .setScale(
        wellig
          ? this.wellenmass(s.s) * (0.8 + z() * 0.4)
          : (strich ? 0.8 + z() * 0.6 : 0.45 + z() * 0.55) / 4,
      )
      .setRotation(z() * 6.28)
      .setAlpha(0)
      .setVisible(true);
  }

  // A wave's scale where it starts: as long as about 0.8 of the river is wide there, its frame being 10 units long.
  private wellenmass(stelle: number) {
    const ufer = this.lauf!.ufer,
      k = Math.floor(stelle),
      breit = Math.hypot(ufer[k].x - ufer[ufer.length - 1 - k].x, ufer[k].y - ufer[ufer.length - 1 - k].y);
    return Math.max(0.15, Math.min(0.9, (breit * 0.8) / 10 / 4));
  }

  private verdeckt() {
    const { p, dach } = this,
      bruecken = this.lauf!.bruecken;
    for (let i = 0; i < dach.length; i++)
      if (p.x >= dach[i][0] && p.x <= dach[i][2] && p.y >= dach[i][1] && p.y <= dach[i][3]) return true;
    for (let i = 0; i < bruecken.length; i++) if (imPolygon(p, bruecken[i])) return true;
    return false;
  }

  private treiben = (_zeit: number, dt: number) => {
    const lauf = this.lauf;
    if (!lauf) return;
    const ufer = lauf.ufer,
      letzter = ufer.length - 1,
      sek = this.still.matches ? 0 : dt / 1000;
    for (let i = 0; i < this.zahl; i++) {
      const s = this.schollen[i],
        k = Math.min(this.bis - 1, Math.floor(s.s)),
        f = s.s - k,
        // Left and right bank at the plate's station, between two of the river's stations.
        lx = ufer[k].x + (ufer[k + 1].x - ufer[k].x) * f,
        ly = ufer[k].y + (ufer[k + 1].y - ufer[k].y) * f,
        rx = ufer[letzter - k].x + (ufer[letzter - k - 1].x - ufer[letzter - k].x) * f,
        ry = ufer[letzter - k].y + (ufer[letzter - k - 1].y - ufer[letzter - k].y) * f,
        t = 0.5 + s.quer / 2;
      this.p.x = lx + (rx - lx) * t;
      this.p.y = ly + (ry - ly) * t;
      const ziel = this.verdeckt() ? 0 : 1,
        schritt = dt ? Math.min(1, dt / 260) : 1;
      s.bild.setPosition(this.p.x, this.p.y).setAlpha(s.bild.alpha + (ziel - s.bild.alpha) * schritt);
      const lang = Math.hypot(ufer[k + 1].x - ufer[k].x, ufer[k + 1].y - ufer[k].y) || 1;
      if (s.strich) s.bild.rotation = Math.atan2(ufer[k + 1].y - ufer[k].y, ufer[k + 1].x - ufer[k].x);
      else s.bild.rotation += s.dreh * sek;
      s.s += (TEMPO * s.tempo * sek) / lang;
      if (s.s >= this.bis) s.s = this.von;
    }
  };
}
