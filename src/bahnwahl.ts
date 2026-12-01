import type Phaser from "phaser";
import bankWide from "./assets/prall-180.webp";
import bankTall from "./assets/prall-240.webp";
import yardWide from "./assets/hof-180.webp";
import yardTall from "./assets/hof-240.webp";
import courses from "./bahnen.json";
import { SessionBest } from "./bestmarke";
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
  private readonly changeButtons = [
    document.querySelector<HTMLButtonElement>("#wechsel")!,
    document.querySelector<HTMLButtonElement>("#bahnwahl")!,
  ];
  readonly record = new SessionBest(document.querySelector<HTMLElement>("#best")!);
  bind(change: () => void) {
    for (const button of this.changeButtons) button.addEventListener("click", change);
    return () => {
      for (const button of this.changeButtons) button.removeEventListener("click", change);
    };
  }
  completed(on: boolean) {
    this.changeButtons[0].hidden = !on;
  }
  show() {
    document.querySelector("#bahn")!.textContent = this.course.name;
    document.querySelector("#anleitung")!.textContent =
      this.courseId === "hof"
        ? "Zurückziehen, loslassen. Stahlbande an der Kurve · unten Aus. Im P parken."
        : "Zum P: unten ums Wrack oder oben über die Stahlbande.";
    for (const button of this.changeButtons)
      button.textContent = this.courseId === "hof" ? "Zum Prallhof" : "Zum Übungshof";
    this.record.select(this.courseId);
  }
  switch() {
    this.courseId = this.courseId === "hof" ? "prallhof" : "hof";
    const url = new URL(location.href);
    if (this.courseId === "hof") url.searchParams.delete("bahn");
    else url.searchParams.set("bahn", this.courseId);
    history.replaceState(null, "", url);
    this.show();
  }
}
