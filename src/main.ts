import meshUrl from "./assets/bergehof.bin?url";
import { mountComic } from "./wuestencomic";
import { APRON, DETAIL, WIDTH, canvasHeight, fieldHeight } from "./bildraum";
import Phaser from "phaser";
import { PickupZone } from "./abschlepper";
import { ReliefSprite } from "./relief";
import { makeArt } from "./art";
import { SessionBest } from "./bestmarke";
import { loadSounds, YardAudio } from "./hofklang";
import { SandTracks } from "./fahrspuren";
import { drawPowerArrow } from "./zugpfeil";
import { bindMenu } from "./menue";
import { ScrapHeap } from "./schrott";

const MAX_PULL = 90;
const MAX_SPEED = 360;
const DEAD_ZONE = 3;
const DRAG = 180;
const REBOUND = 0.78;
const RAIL_FACE = 10;
const OUT_MARGIN = 9;
const portrait = matchMedia("(orientation: portrait)");
const orientationHeight = () => (portrait.matches ? 360 : 180);

class Yard extends Phaser.Scene {
  private audio!: YardAudio;
  private car!: ReliefSprite;
  private heaps!: ScrapHeap[];
  private target!: ScrapHeap;
  private readonly job = document.querySelector<HTMLElement>("#auftrag")!;
  private readonly jobHint = this.job.textContent;
  private tracks!: SandTracks;
  private arrow!: Phaser.GameObjects.Graphics;
  private speed = 0;
  private strokes = 0;
  private zone!: PickupZone;
  private finished = false;
  private readonly menu = document.querySelector<HTMLDetailsElement>("#spielmenue")!;
  private readonly replay = document.querySelector<HTMLButtonElement>("#replay")!;
  private lieX = 0;
  private lieY = 0;
  private outLine!: Phaser.GameObjects.Image;
  private readonly record = new SessionBest(document.querySelector<HTMLElement>("#best")!);
  private readonly counter = document.querySelector<HTMLElement>("#strokes")!;
  private readonly note = document.querySelector<HTMLElement>("#shot-note")!;
  private pointer: number | null = null;
  private startX = 0;
  private startY = 0;
  private oldHeading = 0;

  preload() {
    this.load.binary("comic-modelle", meshUrl);
    loadSounds(this);
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(DETAIL).setScroll(0, -APRON);
    this.audio = new YardAudio(this);
    makeArt(this);
    this.add.image(0, 0, "hof").setOrigin(0).setDepth(-1).setName("sand");
    this.outLine = this.add
      .image(0, fieldHeight(this) - OUT_MARGIN, "auslinie")
      .setOrigin(0)
      .setName("auslinie");
    this.tracks = new SandTracks(this);
    this.zone = new PickupZone(this);
    const clang = () => this.audio.hit("blech", 0.78);
    this.target = new ScrapHeap(
      this,
      () => {
        clang();
        this.job.textContent = "X geräumt.";
      },
      true,
    );
    this.heaps = [new ScrapHeap(this, clang), this.target];
    this.car = new ReliefSprite(this, 108, fieldHeight(this) * 0.6, "kombi").setName("wagen");
    this.arrow = this.add.graphics().setDepth(4).setName("zugpfeil").setVisible(false);
    mountComic(this, this.car, this.heaps, this.zone);
    const canvas = this.game.canvas;
    const unbindMenu = bindMenu(this.menu, this.restart, this.abort);
    this.replay.addEventListener("click", this.restart);
    canvas.addEventListener("pointerdown", this.begin);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.end);
    canvas.addEventListener("lostpointercapture", this.cancel);
    canvas.addEventListener("pointercancel", this.cancel);
    window.addEventListener("blur", this.abort);
    portrait.addEventListener("change", this.resizeField);
    this.events.once("shutdown", () => {
      unbindMenu();
      this.replay.removeEventListener("click", this.restart);
      canvas.removeEventListener("pointerdown", this.begin);
      canvas.removeEventListener("pointermove", this.move);
      canvas.removeEventListener("pointerup", this.end);
      canvas.removeEventListener("lostpointercapture", this.cancel);
      canvas.removeEventListener("pointercancel", this.cancel);
      window.removeEventListener("blur", this.abort);
      portrait.removeEventListener("change", this.resizeField);
    });
  }

  private resizeField = () => {
    this.abort();
    if (this.strokes > 0 || fieldHeight(this) === orientationHeight()) return;
    this.scale.setGameSize(WIDTH * DETAIL, canvasHeight(orientationHeight()));
    this.zone.resize(fieldHeight(this));
    for (const heap of this.heaps) heap.resize(fieldHeight(this));
    this.outLine.y = fieldHeight(this) - OUT_MARGIN;
    this.car.y = fieldHeight(this) * 0.6;
  };

  private begin = (e: PointerEvent) => {
    if (this.menu.open) return;
    if (this.finished || e.button !== 0 || !e.isPrimary || this.pointer !== null || this.speed > 0) return;
    this.pointer = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.oldHeading = this.car.rotation;
    this.game.canvas.setPointerCapture(e.pointerId);
  };

  private aim(e: PointerEvent) {
    const bounds = this.game.canvas.getBoundingClientRect();
    const dx = ((this.startX - e.clientX) * WIDTH) / bounds.width;
    const dy = ((this.startY - e.clientY) * WIDTH) / bounds.width;
    const length = Math.min(Math.hypot(dx, dy), MAX_PULL);
    const power = Math.max(0, (length - DEAD_ZONE) / (MAX_PULL - DEAD_ZONE));
    this.arrow.setVisible(power > 0);
    if (power === 0) {
      this.car.rotation = this.oldHeading;
      return 0;
    }
    const angle = Math.atan2(dy, dx);
    this.car.rotation = angle;
    drawPowerArrow(this.arrow, this.car, power);
    return power;
  }

  private move = (e: PointerEvent) => {
    if (this.pointer === e.pointerId) this.aim(e);
  };

  private end = (e: PointerEvent) => {
    if (this.pointer !== e.pointerId) return;
    // With constant drag the stopping distance grows with the square of launch speed.
    this.speed = MAX_SPEED * this.aim(e);
    if (this.speed > 0) {
      this.audio.drive(this.speed / MAX_SPEED);
      this.audio.hit("kies", 0.24 + (0.43 * this.speed) / MAX_SPEED);
      this.lieX = this.car.x;
      this.lieY = this.car.y;
      this.counter.textContent = String(++this.strokes);
      this.note.textContent = "";
      for (const heap of this.heaps) heap.beginPass();
      this.tracks.beginShot(this.car);
    }
    this.pointer = null;
    this.arrow.setVisible(false);
  };

  private cancel = (e: PointerEvent) => {
    if (this.pointer === e.pointerId) this.abort();
  };

  private abort = () => {
    if (this.pointer === null) return;
    this.car.rotation = this.oldHeading;
    this.pointer = null;
    this.arrow.setVisible(false);
  };

  update(_time: number, delta: number) {
    if (this.speed <= 0) return;
    let remaining = delta / 1000;
    while (this.speed > 0 && remaining > 0) remaining = this.roll(remaining);
    this.audio.drive(this.speed / MAX_SPEED);
  }

  private settle() {
    if (!this.zone.contains(this.car)) return;
    this.finished = true;
    this.note.textContent = "Der Abschlepper kommt.";
    const improved = this.record.finish(this.strokes);
    this.zone.collect(this.car, () => {
      this.note.textContent = `${improved ? "Neue Bestmarke!" : "Abgeholt!"} ${this.strokes} Schnipper.`;
      if (this.target.cleared) this.note.textContent += " ★ Auftragsstern";
      this.replay.hidden = false;
    });
  }

  private restart = () => {
    this.abort();
    this.speed = 0;
    this.audio.drive(0);
    this.zone.cancelPickup();
    this.finished = false;
    this.strokes = 0;
    this.resizeField();
    this.counter.textContent = "0";
    this.note.textContent = "";
    this.replay.hidden = true;
    this.car
      .setPosition(108, fieldHeight(this) * 0.6)
      .setRotation(0)
      .setDepth(0);
    this.tracks.clear();
    this.job.textContent = this.jobHint;
    for (const heap of this.heaps) heap.reset();
  };

  private roll(remaining: number) {
    const seconds = Math.min(remaining, this.speed / DRAG);
    const nextSpeed = Math.max(0, this.speed - DRAG * seconds);
    const distance = ((this.speed + nextSpeed) * seconds) / 2;
    const dx = Math.cos(this.car.rotation),
      dy = Math.sin(this.car.rotation);
    const side = edgeDistance(dx > 0 ? WIDTH - 14 - this.car.x : this.car.x - 14, dx);
    const noseHeight = 12 * Math.abs(dy) + 6 * Math.abs(dx);
    const edge = edgeDistance(dy > 0 ? this.outLine.y - this.car.y : this.car.y - RAIL_FACE - noseHeight, dy);
    const step = Math.min(distance, side, edge);
    for (const heap of this.heaps) heap.cross(this.car.x, this.car.y, dx, dy, step);
    this.car.setPosition(this.car.x + dx * step, this.car.y + dy * step);
    this.tracks.extend(step);

    if (distance < Math.min(side, edge)) {
      this.speed = nextSpeed;
      if (nextSpeed === 0) this.settle();
      return 0;
    }
    if (side < edge) {
      this.speed = 0;
      return 0;
    }
    if (dy > 0) {
      this.speed = 0;
      this.car.setPosition(this.lieX, this.lieY).setRotation(this.oldHeading);
      this.note.textContent = "Aus · zurück am letzten Standplatz";
      return 0;
    }
    // Apply drag up to the impact, then spend the rest of the frame on the reflected trajectory.
    const impactSpeed = Math.sqrt(Math.max(0, this.speed * this.speed - 2 * DRAG * step));
    const timeToRail = (2 * step) / (this.speed + impactSpeed);
    this.audio.hit("bande", 0.28 + (0.55 * impactSpeed) / MAX_SPEED);
    this.speed = impactSpeed * REBOUND;
    for (const heap of this.heaps) heap.beginPass();
    this.tracks.rebound(this.car, Math.atan2(-dy, dx));
    return remaining - timeToRail;
  }
}

function edgeDistance(room: number, component: number) {
  return Math.abs(component) < 1e-10 ? Infinity : Math.max(0, room) / Math.abs(component);
}

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  parent: "yard",
  input: { mouse: false, touch: false, keyboard: false },
  width: WIDTH * DETAIL,
  height: canvasHeight(orientationHeight()),
  pixelArt: false,
  backgroundColor: "#ad805e",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: Yard,
});
Object.assign(window, { game });
