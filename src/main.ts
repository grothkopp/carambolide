import { bindYard, resizeYard, startGame } from "./hofstart";
import { Holztransport } from "./holztransport";
import { Pendelsteg } from "./pendelsteg";
import { Eisbrecher } from "./eisbrecher";
import { Sandgrube } from "./sandgrube";
import { Fahrgrund } from "./fahrgrund";
import { Bahnwahl, loadCourts, yardBackdrop } from "./bahnwahl";
import { Blechspuren } from "./blechspuren";
import { Verladung } from "./verladung";
import { Hofkamera } from "./hofkamera";
import { travel, fallNotice } from "./fahrweg";
import { fixtures, type Fixture } from "./hofplan";
import { mountComic } from "./wuestencomic";
import { APRON, DETAIL, fieldHeight } from "./bildraum";
import Phaser from "phaser";
import { PickupZone } from "./abschlepper";
import { ReliefSprite } from "./relief";
import { makeArt } from "./art";
import { loadSounds, YardAudio } from "./hofklang";
import { SandTracks } from "./fahrspuren";
import { drawPowerArrow, pullAim } from "./zugpfeil";
import { ScrapHeap } from "./schrott";

const MAX_SPEED = 360;

class Yard extends Phaser.Scene {
  private readonly selection = new Bahnwahl();
  private view!: Hofkamera;
  private audio!: YardAudio;
  private car!: ReliefSprite;
  private wear!: Blechspuren;
  private heaps!: ScrapHeap[];
  private target!: ScrapHeap;
  private readonly job = document.querySelector<HTMLElement>("#auftrag")!;
  private readonly jobHint = this.job.textContent;
  private tracks!: SandTracks;
  private arrow!: Phaser.GameObjects.Graphics;
  private objects: Fixture[] = [];
  private ground!: Fahrgrund;
  private readonly wood = new Holztransport();
  private readonly ferry = new Pendelsteg();
  private readonly ship = new Eisbrecher();
  private readonly pit = new Sandgrube();
  private readonly jump = new Verladung();
  private speed = 0;
  private strokes = 0;
  private zone!: PickupZone;
  private finished = false;
  private readonly menu = document.querySelector<HTMLDetailsElement>("#spielmenue")!;
  private lieX = 0;
  private lieY = 0;
  private setBackdrop!: ReturnType<typeof yardBackdrop>;
  private readonly counter = document.querySelector<HTMLElement>("#strokes")!;
  private readonly note = document.querySelector<HTMLElement>("#shot-note")!;
  private pointer: number | null = null;
  private startX = 0;
  private startY = 0;
  private oldHeading = 0;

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
    this.zone = new PickupZone(this);
    const clang = () => this.audio.hit("blech", 0.78);
    this.target = new ScrapHeap(
      this,
      () => {
        clang();
        this.job.textContent = "X geräumt.";
        const logHint = this.wood.release();
        if (logHint) this.note.textContent = logHint;
        if (this.ship.release()) this.note.textContent = "Trosse los · Bug schwenkt";
        if (this.pit.release()) this.note.textContent = "Keil gelöst · Kies rutscht";
      },
      true,
    );
    this.heaps = [new ScrapHeap(this, clang), this.target];
    this.car = new ReliefSprite(this, 0, 0, "kombi").setName("wagen");
    this.wear = new Blechspuren(this.car);
    this.arrow = this.add.graphics().setDepth(4).setName("zugpfeil").setVisible(false);
    this.placeCourse();
    this.view = new Hofkamera(this, this.car, this.zone.paint);
    this.selection.show();
    mountComic(this.wear, this.heaps, this.zone, this.tracks, {
      course: () => this.selection.course,
      latch: this.jump.latch,
      pit: this.pit,
      wood: this.wood,
      ferry: this.ferry,
      ship: this.ship,
    });
    bindYard(this, {
      view: this.view,
      selection: this.selection,
      menu: this.menu,
      begin: this.begin,
      move: this.move,
      end: this.end,
      cancel: this.cancel,
      abort: this.abort,
      restart: this.restart,
      resize: this.resizeField,
    });
  }

  private resizeField = () => resizeYard(this, this.strokes, this.abort, () => this.placeCourse());

  private placeCourse() {
    const height = fieldHeight(this),
      baseline = height * 0.6,
      course = this.selection.course;
    this.objects = fixtures(height, course);
    this.ground = new Fahrgrund(course, height);
    this.setBackdrop(this.selection.courseId, height);
    this.wear.reset(baseline, !("kulisse" in course) || "pit" in course);
    this.zone.place(course.park, baseline);
    this.heaps[0].place(course.scrap, baseline);
    this.target.place(course.target, baseline);
    this.car.setPosition(course.start[0], baseline + course.start[1]);
    const rampHint = this.jump.place(this.car, course, this.objects, height);
    const woodHint = this.wood.place(course, height, this.objects);
    const crossing = this.ferry.place(course, height);
    const shipHint = this.ship.place(course, this.objects, baseline);
    this.note.textContent = this.pit.place(course, height) || crossing || shipHint || woodHint || rampHint;
    this.events.emit("bahnstart", course);
  }

  private begin = (e: PointerEvent) => {
    if (this.menu.open || this.jump.latch.moving || this.pit.moving || this.wood.moving || this.ship.moving)
      return;
    if (this.finished || e.button !== 0 || !e.isPrimary || this.pointer !== null || this.speed > 0) return;
    this.pointer = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.oldHeading = this.car.rotation;
    this.game.canvas.setPointerCapture(e.pointerId);
  };

  private aim(e: PointerEvent) {
    const { angle, power } = pullAim(this.game.canvas, this.startX - e.clientX, this.startY - e.clientY);
    this.view.aim(power);
    this.arrow.setVisible(power > 0);
    this.car.rotation = power > 0 ? angle : this.oldHeading;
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
      this.ferry.markLie(this.car.x, this.car.y);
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
    this.view.aim(0);
    this.car.rotation = this.oldHeading;
    this.pointer = null;
    this.arrow.setVisible(false);
  };

  update(_time: number, delta: number) {
    this.ferry.tick(delta, this.car, !this.finished && this.speed === 0);
    this.view.lookAhead = this.jump.latch.lookAhead(this.car.x) + this.wood.lookAhead(this.car.x);
    if (this.jump.latch.tick(delta)) {
      this.note.textContent = "Rampe frei · mit Schwung zum P";
      this.audio.hit("blech", 0.65);
    }
    const woodHint = this.wood.tick(delta);
    if (woodHint) this.note.textContent = woodHint;
    if (this.ship.tick(delta)) this.note.textContent = "Fahrrinne frei · zum P";
    if (this.pit.tick(delta)) this.note.textContent = "Senke gefüllt · Kiesweg zum P frei";
    if (this.arrow.visible) drawPowerArrow(this.arrow, this.car, this.view.power, this.view);
    if (this.speed <= 0) return;
    let remaining = delta / 1000;
    while (this.speed > 0 && remaining > 0) remaining = this.roll(remaining);
    if (this.speed === 0) this.view.shotStopped();
    this.audio.drive(this.speed / MAX_SPEED);
  }

  private settle() {
    if (!this.zone.contains(this.car)) return;
    this.finished = true;
    this.selection.pickup(this.zone, this.car, this.strokes, this.target.cleared, this.note);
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
    this.selection.closeResult();
    this.placeCourse();
    this.car.setRotation(0).setDepth(0);
    this.view.survey();
    this.tracks.clear();
    this.job.textContent = this.jobHint;
    for (const heap of this.heaps) heap.reset();
  };

  private roll(remaining: number) {
    const seconds = this.ground.interval(remaining);
    const next = travel(this.car, this.speed, seconds, this.ground, this.objects);
    for (const heap of this.heaps) heap.cross(this.car.x, this.car.y, next.dx, next.dy, next.step);
    const fromX = this.car.x,
      fromY = this.car.y;
    const fell = this.jump.advance(this.car, next, this.tracks);
    this.wear.cross(fromX, fromY);
    if (next.event === "bank") {
      this.wear.impact(next.normalSpeed);
      this.audio.hit("bande", 0.28 + (0.55 * next.speed) / MAX_SPEED);
      for (const heap of this.heaps) heap.beginPass();
      this.tracks.rebound(this.car, next.heading);
    }
    if (next.event === "raised") this.note.textContent = "Rampe oben · erst die Busflanke anstoßen";
    if (this.jump.latch.hit(next.contact)) this.note.textContent = "Bus rutscht · Rampe fällt";
    if (next.event === "solid") this.audio.hit("blech", 0.38 + (0.4 * this.speed) / MAX_SPEED);
    this.speed = next.speed;
    const reason =
      this.wood.cross(this.car) ||
      this.ferry.fallAt(this.car.x, this.car.y) ||
      this.pit.fallAt(this.car.x, this.car.y) ||
      fallNotice(fell, next.event);
    if (reason) {
      this.speed = 0;
      this.car.setPosition(this.lieX, this.ferry.restoreY(this.lieY)).setRotation(this.oldHeading);
      this.jump.reset(this.car);
      this.wood.cross(this.car);
      this.note.textContent = reason;
    } else if (this.speed === 0) this.settle();
    return remaining - seconds + next.time;
  }
}

startGame(Yard);
