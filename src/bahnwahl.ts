import { ladeAnfahrtsbild } from "./anfahrtsbild";
import { loadKleinteile } from "./kleinteile";
import type { PickupZone } from "./abschlepper";
import type { ReliefSprite } from "./relief";
import { Clubrunde } from "./clubrunde";
import woodYards from "./assets/holztransport.bin?url";
import { loadWoodFrames } from "./holzbild";
import ferryModels from "./assets/faehrkai.bin?url";
import ferryDeck from "./assets/ferryDeck.webp";
import iceFloe from "./assets/iceFloe.webp";
import packIce from "./assets/packeiskai.bin?url";
import outerYards from "./assets/aussenhoefe.bin?url";
import faunaUrl from "./assets/tiere.bin?url";
import faunaSheet from "./assets/tiere.webp";
import { loadRampFrames } from "./rampenbild";
import wearMeshes from "./assets/blechspuren.bin?url";
import wearArt from "./assets/blechspuren.png";
import meshUrl from "./assets/bergehof.bin?url";
import { APRON, RAND, UMLAND, fieldHeight } from "./bildraum";
import type Phaser from "phaser";
import biomeUrl from "./assets/biome.bin?url";
import worlds from "./welten.json";
import courses from "./bahnen.json";
import { ClubBoard } from "./clubhaus";
import { ClubScores, type CourseId } from "./bestmarke";
export function loadCourts(loader: Phaser.Loader.LoaderPlugin) {
  ladeAnfahrtsbild(loader);
  loader.on("progress", (fraction: number) => {
    document.querySelector("progress")!.value = fraction;
  });
  loadKleinteile(loader);
  loadWoodFrames(loader);
  loader.binary("holztransport", woodYards);
  loadRampFrames(loader);
  loader.binary("faehrkai", ferryModels);
  loader.image("ferryDeck", ferryDeck);
  loader.image("iceFloe", iceFloe);
  loader.binary("packeiskai", packIce);
  loader.binary("aussenhoefe", outerYards);
  loader.binary("wildtiere", faunaUrl);
  loader.spritesheet("tiere", faunaSheet, { frameWidth: 96, frameHeight: 96 });
  loader.binary("comic-blech", wearMeshes);
  loader.spritesheet("blechspuren", wearArt, { frameWidth: 48, frameHeight: 48 });
  loader.binary("comic-modelle", meshUrl);
  const outskirts = import.meta.glob<string>("./assets/umland-*.webp", { eager: true, import: "default" });
  for (const [path, url] of Object.entries(outskirts)) loader.image(path.slice("./assets/".length, -5), url);
  loader.binary("biom-modelle", biomeUrl);
  const yards = import.meta.glob<string>("./assets/*-{180,240}.webp", { eager: true, import: "default" });
  for (const id of Object.keys(courses)) {
    const file = id === "prallhof" ? "prall" : id;
    for (const height of [180, 240]) loader.image(id + height, yards[`./assets/${file}-${height}.webp`]);
  }
}

export function yardBackdrop(scene: Phaser.Scene) {
  const ground = (x: number, y: number, key: string, depth: number) =>
    scene.add
      .image(x, y, key + fieldHeight(scene))
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(depth);
  const outside = ground(-RAND, -APRON - UMLAND, "umland-hof", -2);
  const yard = ground(0, -APRON, "hof", -1).setName("sand");
  return (id: CourseId, height: number) => {
    outside.setTexture("umland-" + id + height);
    yard.setTexture(id + height);
  };
}

const order = Object.keys(courses) as CourseId[];
function routeId() {
  const id = new URLSearchParams(location.search).get("bahn") as CourseId;
  return order.includes(id) ? id : undefined;
}
export class Bahnwahl {
  courseId: CourseId = routeId() ?? "hof";
  get course() {
    return courses[this.courseId];
  }
  private readonly resultDialog = document.querySelector<HTMLDialogElement>("#ergebnis")!;
  private readonly next = document.querySelector<HTMLButtonElement>("#wechsel")!;
  private readonly round = new Clubrunde();
  readonly record = new ClubScores();
  private readonly club = new ClubBoard(this.record);
  private get other(): CourseId {
    return order[(order.indexOf(this.courseId) + 1) % order.length];
  }
  bind(restart: () => void) {
    const menu = document.querySelector<HTMLDetailsElement>("#spielmenue")!;
    const select = (id: CourseId) => {
      this.courseId = id;
      this.route(id);
      this.show();
      restart();
    };
    const next = () => select(this.round.advance() ?? this.other);
    const stay = (e: Event) => e.preventDefault();
    this.resultDialog.addEventListener("cancel", stay);
    this.next.addEventListener("click", next);
    const unbind = this.club.bind(
      (id, round) => {
        this.round.start(!!round);
        select(id);
      },
      () => {
        this.round.start(false);
        menu.open = false;
        restart();
        this.route(null);
        return this.courseId;
      },
    );
    if (!routeId()) this.club.open();
    return () => {
      this.resultDialog.removeEventListener("cancel", stay);
      this.next.removeEventListener("click", next);
      unbind();
    };
  }
  private route(id: CourseId | null) {
    const url = new URL(location.href);
    if (id) url.searchParams.set("bahn", id);
    else url.searchParams.delete("bahn");
    history.replaceState(null, "", url);
  }
  pickup(zone: PickupZone, car: ReliefSprite, strokes: number, target: boolean, note: HTMLElement) {
    note.textContent = "Der Abschlepper kommt.";
    const improved = this.record.finish(strokes, target);
    zone.collect(car, () => {
      note.textContent = "";
      this.result(strokes, target, improved);
    });
  }
  result(strokes: number, target: boolean, improved: boolean) {
    document.querySelector("#ergebnisbahn")!.textContent = this.course.name;
    document.querySelector("#ergebnistitel")!.textContent = improved ? "Neue Bestmarke!" : "Abgeholt!";
    document.querySelector("#rundenzahl")!.textContent = String(strokes);
    for (const [id, earned] of [
      ["stern-auftrag", target],
      ["stern-par", strokes <= this.course.par],
    ] as const) {
      const badge = document.getElementById(id)!;
      badge.classList.toggle("offen", !earned);
      badge.querySelector("b")!.textContent = earned ? "★" : "☆";
      badge.setAttribute("aria-label", badge.textContent!.trim() + (earned ? " verdient" : " offen"));
    }
    const completed = this.round.record(this.courseId, strokes, target);
    if (completed) {
      document.querySelector("#ergebnistitel")!.textContent = "Clubrunde geschafft!";
      this.next.textContent = "Neue Clubrunde";
    }
    document.getElementById("replay")!.textContent = completed
      ? "Letzte Bahn wiederholen"
      : "Noch eine Runde";
    document.getElementById("bericht")!.hidden = completed;
    document.getElementById("shot-note")!.hidden = true;
    this.resultDialog.showModal();
  }
  closeResult() {
    this.resultDialog.close();
    document.getElementById("shot-note")!.hidden = false;
  }
  show() {
    document.querySelector("#bahn")!.textContent = this.course.name;
    const description = worlds.flatMap((w) => w.bahnen).find((b) => b.id === this.courseId);
    document.querySelector("#anleitung")!.textContent = description?.linie ?? this.course.job;
    this.next.textContent = "Weiter zum " + courses[this.other].name;
    this.record.select(this.courseId);
  }
}
