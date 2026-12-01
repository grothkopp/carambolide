import type Phaser from "phaser";
import bankWide from "./assets/prall-180.webp";
import bankTall from "./assets/prall-240.webp";
import yardWide from "./assets/hof-180.webp";
import yardTall from "./assets/hof-240.webp";
import courses from "./bahnen.json";
import { ClubBoard } from "./clubhaus";
import { ClubScores, type CourseId } from "./bestmarke";
export function loadCourts(loader: Phaser.Loader.LoaderPlugin) {
  loader.image("hof180", yardWide);
  loader.image("hof240", yardTall);
  loader.image("prallhof180", bankWide);
  loader.image("prallhof240", bankTall);
}

export class Bahnwahl {
  courseId: keyof typeof courses =
    new URLSearchParams(location.search).get("bahn") === "prallhof" ? "prallhof" : "hof";
  get course() {
    return courses[this.courseId];
  }
  private readonly resultDialog = document.querySelector<HTMLDialogElement>("#ergebnis")!;
  private readonly next = document.querySelector<HTMLButtonElement>("#wechsel")!;
  readonly record = new ClubScores();
  private readonly club = new ClubBoard(this.record);
  private get other(): CourseId {
    return this.courseId === "hof" ? "prallhof" : "hof";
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
    const route = new URLSearchParams(location.search).get("bahn");
    if (route !== "hof" && route !== "prallhof") this.club.open();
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
        : "Zum P: unten ums Wrack oder oben über die Stahlbande.";
    this.next.textContent = "Weiter zum " + courses[this.other].name;
    this.record.select(this.courseId);
  }
}
