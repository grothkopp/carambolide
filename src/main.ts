import { setText } from "./sprache";
import type { Anlauf } from "./anfahrten";
import { abschlag } from "./kurseinrichtung";
import { bindYard, resizeYard, startGame } from "./hofstart";
import { createDrag, isNearCar, pullVector, type DragAnchor } from "./steuerung";
import { Holztransport } from "./holztransport";
import { Pendelsteg } from "./pendelsteg";
import { Eisbrecher } from "./eisbrecher";
import { Sandgrube } from "./sandgrube";
import { Stadthof } from "./stadthof";
import { Karambol } from "./karambol";
import { bam, busyMechanisms, handleStep, placeMechanisms, tickMechanisms, triggerTarget } from "./hofablauf";
import { wasserkontakt } from "./wasserkontakt";
import { wasserlauf } from "./wasserlauf";
import { Fahrgrund } from "./fahrgrund";
import { Bahnwahl, loadCourts, yardBackdrop } from "./bahnwahl";
import { Blechspuren } from "./blechspuren";
import { Verladung } from "./verladung";
import { Hofkamera } from "./hofkamera";
import { travel } from "./fahrweg";
import type { Fixture } from "./hofplan";
import { mountComic } from "./wuestencomic";
import { APRON, DETAIL, fieldHeight } from "./bildraum";
import Phaser from "phaser";
import { PickupZone } from "./abschlepper";
import { ReliefSprite } from "./relief";
import { makeArt } from "./art";
import { loadSounds, YardAudio } from "./hofklang";
import { SandTracks } from "./fahrspuren";
import { drawPowerArrow, drawSightline, launchSpeed, MAX_SPEED, pullAim } from "./zugpfeil";
import { ScrapHeap } from "./schrott";

class Yard extends Phaser.Scene {
  private bahn!: Anlauf;
  readonly selection = new Bahnwahl();
  view!: Hofkamera;
  audio!: YardAudio;
  car!: ReliefSprite;
  wear!: Blechspuren;
  heaps!: ScrapHeap[];
  target!: ScrapHeap;
  readonly job = document.querySelector<HTMLElement>("#auftrag")!;
  tracks!: SandTracks;
  private arrow!: Phaser.GameObjects.Graphics;
  private sight!: Phaser.GameObjects.Graphics;
  objects: Fixture[] = [];
  ground!: Fahrgrund;
  readonly wood = new Holztransport();
  readonly ferry = new Pendelsteg();
  readonly ship = new Eisbrecher();
  readonly pit = new Sandgrube();
  readonly jump = new Verladung();
  city!: Stadthof;
  fx!: Karambol;
  speed = 0;
  private strokes = 0;
  private zone!: PickupZone;
  private finished = false;
  readonly menu = document.querySelector<HTMLDetailsElement>("#spielmenue")!;
  private lie = { x: 0, y: 0 };
  private setBackdrop!: ReturnType<typeof yardBackdrop>;
  private readonly counter = document.querySelector<HTMLElement>("#strokes")!;
  readonly note = document.querySelector<HTMLElement>("#shot-note")!;
  private pointer: number | null = null;
  private pullAnywhere = () => false;
  private drag: DragAnchor = createDrag(0, 0, 0, false);

  preload() {
    loadCourts(this.load);
    loadSounds(this);
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(DETAIL).setScroll(0, -APRON);
    this.audio = new YardAudio(this);
    makeArt(this);
    this.setBackdrop = yardBackdrop(this);
    this.tracks = new SandTracks(this);
    this.city = new Stadthof(this, this.tracks);
    this.fx = new Karambol(this);
    this.zone = new PickupZone(this);
    const clang = (weich?: boolean) => bam(this, weich);
    this.target = new ScrapHeap(this, () => triggerTarget(this), true);
    this.heaps = [new ScrapHeap(this, clang), this.target];
    this.car = new ReliefSprite(this, 0, 0, "kombi").setName("wagen");
    this.wear = new Blechspuren(this.car, clang);
    this.sight = this.add.graphics().setDepth(3.8).setName("ziellinie").setVisible(false);
    this.arrow = this.add.graphics().setDepth(4).setName("zugpfeil").setVisible(false);
    this.placeCourse();
    this.view = new Hofkamera(this, this.car, this.zone, this.bahn);
    this.selection.show();
    mountComic(this.wear, this.heaps, this.zone, this.tracks, {
      course: () => this.selection.course,
      latch: this.jump.latch,
      pit: this.pit,
      wood: this.wood,
      ferry: this.ferry,
      ship: this.ship,
    });
    bindYard(this, this);
  }

  onPullMode = (read: () => boolean) => {
    this.pullAnywhere = read;
  };
  refund = () => (this.counter.textContent = String((this.strokes = Math.max(0, this.strokes - 1))));
  resize = () => resizeYard(this, this.strokes, this.abort, () => this.placeCourse());

  private placeCourse() {
    const height = fieldHeight(this),
      baseline = height * 0.6,
      course = this.selection.course;
    ({ bahn: this.bahn, objects: this.objects } = abschlag(this.selection, this.wear));
    this.ground = new Fahrgrund(course, height, wasserlauf(this.selection.courseId, height, this.bahn));
    this.setBackdrop(this.selection.courseId, height);
    this.zone.place(course.park, baseline, this.objects);
    this.view?.setCourse(this.bahn);
    this.heaps[0].place(course.scrap, baseline);
    this.target.place(course.target, baseline);
    placeMechanisms(this, course, this.objects, height);
    this.fx.reset(this.bahn.biom, this.car);
    this.events.emit("bahnstart", course);
  }

  begin = (e: PointerEvent) => {
    if (this.menu.open || busyMechanisms(this) || this.finished) return;
    if (e.button !== 0 || !e.isPrimary || this.pointer !== null || this.speed > 0) return;
    const rect = this.game.canvas.getBoundingClientRect();
    const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (!this.pullAnywhere() && !isNearCar(this.game.canvas, this.view, this.car, at)) return;
    this.pointer = e.pointerId;
    this.drag = createDrag(e.clientX, e.clientY, this.car.rotation, this.view.beginAim());
    this.game.canvas.setPointerCapture(e.pointerId);
  };

  private aim(clientX: number, clientY: number) {
    const pull = pullVector(this.drag, clientX, clientY, this.game.canvas);
    const { angle, power } = pullAim(this.game.canvas, pull.dx, pull.dy);
    this.view.aim(power);
    this.arrow.setVisible(power > 0);
    this.sight.setVisible(power > 0.04);
    if (power > 0) this.fx.hideCue();
    this.car.rotation = power > 0 ? angle : this.drag.heading;
    return power;
  }

  move = (e: PointerEvent) => {
    if (this.pointer === e.pointerId) this.aim(e.clientX, e.clientY);
  };

  end = (e: PointerEvent) => {
    if (this.pointer !== e.pointerId) return;
    const power = this.aim(e.clientX, e.clientY);
    // With constant drag the stopping distance grows with the square of launch speed.
    this.speed = launchSpeed(power);
    if (this.speed > 0) {
      this.view.launch();
      this.audio.drive(this.speed / MAX_SPEED);
      this.audio.hit("kies", 0.24 + (0.43 * this.speed) / MAX_SPEED);
      this.ferry.markLie(this.car.x, this.car.y);
      if (!this.city.onLane(this.car.x)) this.lie = { x: this.car.x, y: this.car.y };
      this.counter.textContent = String(++this.strokes);
      setText(this.note, "");
      for (const heap of this.heaps) heap.beginPass();
      this.tracks.beginShot(this.car, power);
      this.fx.launch(this.car, power);
    } else {
      this.view.cancelAim();
    }
    this.pointer = null;
    this.arrow.setVisible(false);
    this.sight.setVisible(false);
  };

  cancel = (e: PointerEvent) => {
    if (this.pointer === e.pointerId) this.abort();
  };

  abort = () => {
    if (this.pointer === null) return;
    this.view.cancelAim();
    this.car.rotation = this.drag.heading;
    this.pointer = null;
    this.arrow.setVisible(false);
    this.sight.setVisible(false);
  };

  update(_time: number, delta: number) {
    this.ferry.tick(delta, this.car, !this.finished && this.speed === 0);
    tickMechanisms(this, delta);
    const grabRing = !this.pullAnywhere() && this.speed === 0 && !this.finished;
    this.fx.tick(delta, this.car, this.arrow.visible, this.strokes, grabRing);
    if (this.sight.visible) drawSightline(this.sight, this.car, this.view.power, this.objects);
    if (this.arrow.visible) drawPowerArrow(this.arrow, this.car, this.view.power, this.view);
    if (this.speed <= 0) return this.rest();
    let remaining = delta / 1000;
    while (this.speed > 0 && remaining > 0) remaining = this.roll(remaining);
    if (this.speed === 0) this.view.shotStopped();
    this.audio.drive(this.speed / MAX_SPEED);
  }

  // Traffic honks a car that stopped in its way back to the last lie outside the lane.
  private rest() {
    const reason = this.finished ? "" : this.city.restHazard(this.car);
    if (!reason) return;
    this.abort();
    this.resetLie(reason, false, true);
    this.view.shotStopped();
  }

  private settle() {
    if (!this.zone.contains(this.car)) return;
    this.finished = true;
    this.audio.fx(this.selection.isFinal ? "finale" : "pickup");
    this.fx.smash(this.car.x, this.car.y, "★");
    this.selection.pickup(this.zone, this.car, Math.max(1, this.strokes), this.target.cleared, this.note);
  }

  restart = () => {
    this.abort();
    this.speed = 0;
    this.audio.drive(0);
    this.zone.cancelPickup();
    this.finished = false;
    this.strokes = 0;
    this.resize();
    this.counter.textContent = "0";
    setText(this.note, "");
    this.selection.closeResult();
    this.placeCourse();
    this.car.setDepth(0);
    this.view.survey();
    this.tracks.clear();
    for (const heap of this.heaps) heap.reset();
  };

  private roll(remaining: number) {
    const seconds = this.ground.interval(remaining);
    const next = travel(this.car, this.speed, seconds, this.ground, this.objects);
    for (const heap of this.heaps) heap.cross(this.car.x, this.car.y, next.dx, next.dy, next.step);
    const fromX = this.car.x,
      fromY = this.car.y,
      wasAir = this.car.altitude > 0;
    const ditch = this.jump.advance(this.car, next, this.tracks);
    if (!wasAir && this.car.altitude > 4) this.audio.fx("jump");
    this.wear.cross(fromX, fromY, this.speed);
    handleStep(this, next);
    this.speed = next.speed;
    const water = wasserkontakt(this.car, this.ground, this.ferry, this.wood);
    const city = this.city.hazard(this.car, this.car.altitude);
    const reason = ditch || water || this.pit.fallAt(this.car.x, this.car.y) || city;
    if (reason) this.resetLie(reason, !!water, !!city && !reason.includes("Baugrube"));
    else if (this.speed === 0) this.settle();
    return remaining - seconds + next.time;
  }

  private resetLie(reason: string, water: boolean, traffic: boolean) {
    this.fx.hazard(this.car.x, this.car.y, water, traffic);
    this.audio.fx(water ? "splash" : traffic ? "horn" : "pit");
    this.view.kick(0, 1, 0.5);
    this.speed = 0;
    this.car.setPosition(this.lie.x, this.ferry.restoreY(this.lie.y)).setRotation(this.drag.heading);
    this.jump.reset(this.car);
    this.wood.supports(this.car);
    setText(this.note, reason);
  }
}

startGame(Yard);
