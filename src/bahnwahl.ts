import { loadRampFrames } from "./rampenbild";
import meshUrl from "./assets/bergehof.bin?url";
import { APRON, RAND, UMLAND, fieldHeight } from "./bildraum";
import type Phaser from "phaser";
import bankWide from "./assets/prall-180.webp";
import bankTall from "./assets/prall-240.webp";
import yardWide from "./assets/hof-180.webp";
import yardTall from "./assets/hof-240.webp";
import dockWide from "./assets/verladeplatz-180.webp";
import dockTall from "./assets/verladeplatz-240.webp";
import courses from "./bahnen.json";
import { ClubBoard } from "./clubhaus";
import { ClubScores, type CourseId } from "./bestmarke";
export function loadCourts(loader: Phaser.Loader.LoaderPlugin) {
  loader.on("progress", (fraction: number) => {
    document.querySelector("progress")!.value = fraction;
  });
  loader.binary("comic-modelle", meshUrl);
  loadRampFrames(loader);
  const outskirts = import.meta.glob<string>("./assets/umland-*.webp", { eager: true, import: "default" });
  for (const [path, url] of Object.entries(outskirts)) loader.image(path.slice("./assets/".length, -5), url);
  loader.image("verladeplatz180", dockWide);
  loader.image("verladeplatz240", dockTall);
  loader.image("hof180", yardWide);
  loader.image("hof240", yardTall);
  loader.image("prallhof180", bankWide);
  loader.image("prallhof240", bankTall);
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
    const next = () => select(this.other);
    const stay = (e: Event) => e.preventDefault();
    this.resultDialog.addEventListener("cancel", stay);
    this.next.addEventListener("click", next);
    const unbind = this.club.bind(select, () => {
      this.club.choose(this.courseId);
      menu.open = false;
      restart();
      this.route(null);
    });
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
    document.getElementById("shot-note")!.hidden = true;
    this.resultDialog.showModal();
  }
  closeResult() {
    this.resultDialog.close();
    document.getElementById("shot-note")!.hidden = false;
  }
  show() {
    document.querySelector("#bahn")!.textContent = this.course.name;
    document.querySelector("#anleitung")!.textContent =
      this.courseId === "hof"
        ? "Zurückziehen, loslassen. Stahlbande an der Kurve · unten Aus. Im P parken."
        : this.courseId === "prallhof"
          ? "Zum P: unten ums Wrack oder oben über die Stahlbande."
          : "Busflanke anstoßen, dann über die Rampe zum P. Der südliche Umweg ist frei.";
    this.next.textContent = "Weiter zum " + courses[this.other].name;
    this.record.select(this.courseId);
  }
}
