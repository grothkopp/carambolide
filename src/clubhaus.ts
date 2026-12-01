import { bindAtlas } from "./weltatlas";
import courses from "./bahnen.json";
import type { ClubScores, CourseId } from "./bestmarke";
import hof from "./assets/hof-180.webp";
import dock from "./assets/verladeplatz-180.webp";
import prall from "./assets/prall-180.webp";

export class ClubBoard {
  private readonly board = document.querySelector<HTMLDialogElement>("#clubhaus")!;
  private readonly panel = document.querySelector<HTMLElement>("#bahninfo")!;
  private readonly stops = this.board.querySelectorAll<HTMLButtonElement>(".halt");
  private readonly scores: ClubScores;
  private selected: CourseId = "hof";
  constructor(scores: ClubScores) {
    this.scores = scores;
  }
  choose(id: CourseId) {
    this.selected = id;
    this.refresh();
  }
  private refresh() {
    let total = 0;
    for (const stop of this.stops) {
      const id = stop.dataset.course as CourseId;
      const course = courses[id],
        { best, target } = this.scores.score(id);
      const played = Number.isFinite(best);
      const flags = [played, best <= course.par, target];
      const count = flags.filter(Boolean).length;
      total += count;
      stop.setAttribute("aria-label", `${course.name}, ${count} von 3 Sternen`);
      stop.setAttribute("aria-pressed", String(id === this.selected));
      if (id !== this.selected) continue;
      this.panel.querySelector("img")!.src = { hof, prallhof: prall, verladeplatz: dock }[id];
      this.panel.querySelector("h3")!.textContent = course.name;
      this.panel.querySelector(".par")!.textContent =
        course.par === 1 ? "Mit einem Schnipper parken" : `Mit höchstens ${course.par} Schnippern parken`;
      this.panel.querySelector(".auftragstext")!.textContent = course.job;
      this.panel.querySelector(".rekord")!.textContent = played ? `Bestmarke ${best}` : "Keine Bestmarke";
      this.panel.querySelectorAll<HTMLElement>(".stern").forEach((el, i) => {
        el.dataset.earned = String(flags[i]);
        el.querySelector("b")!.textContent = flags[i] ? "★" : "☆";
        el.querySelector("i")!.textContent = flags[i] ? " verdient" : " offen";
      });
    }
    this.board.querySelector(".gesamt")!.textContent = `★ ${total} / ${this.stops.length * 3}`;
    this.board
      .querySelector(".gesamt")!
      .setAttribute("aria-label", `${total} von ${this.stops.length * 3} Sternen`);
  }
  open() {
    this.refresh();
    this.board.showModal();
    this.board.querySelector<HTMLElement>("h2")!.focus();
  }
  bind(select: (id: CourseId) => void, open: () => void) {
    const events = new AbortController(),
      options = { signal: events.signal };
    for (const stop of this.stops)
      stop.addEventListener("click", () => this.choose(stop.dataset.course as CourseId), options);
    const play = (id: CourseId) => {
      this.selected = id;
      this.board.close();
      select(id);
      document.querySelector<HTMLElement>("#spielmenue summary")!.focus({ preventScroll: true });
    };
    bindAtlas(play, events.signal);
    this.panel.querySelector("button")!.addEventListener("click", () => play(this.selected), options);
    for (const el of document.querySelectorAll(".club-oeffnen"))
      el.addEventListener(
        "click",
        () => {
          open();
          this.open();
        },
        options,
      );
    this.board.addEventListener("cancel", (e) => e.preventDefault(), options);
    window.addEventListener(
      "storage",
      () => {
        if (this.board.open) this.refresh();
      },
      options,
    );
    return () => events.abort();
  }
}
