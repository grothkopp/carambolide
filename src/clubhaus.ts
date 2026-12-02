import { fmt, onLanguage, tr } from "./sprache";
import { bindAtlas } from "./weltatlas";
import courses from "./bahnen.json";
import { earnedStars, type ClubScores, type CourseId } from "./bestmarke";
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
    if (!Array.from(this.stops).some((stop) => stop.dataset.course === id)) return;
    this.selected = id;
    this.refresh();
  }
  private refresh() {
    const ids = Object.keys(courses) as CourseId[];
    const total = ids.reduce((n, id) => n + earnedStars(this.scores.score(id), courses[id].par), 0);
    for (const stop of this.stops) {
      const id = stop.dataset.course as CourseId;
      const course = courses[id],
        { best, target } = this.scores.score(id);
      const played = Number.isFinite(best);
      const flags = [played, best <= course.par, target];
      const count = flags.filter(Boolean).length;
      stop.setAttribute(
        "aria-label",
        fmt("{name}, {n} von 3 Sternen", "{name}, {n} of 3 stars", { name: tr(course.name), n: count }),
      );
      stop.querySelector("span")!.textContent = tr(course.name);
      stop.setAttribute("aria-pressed", String(id === this.selected));
      if (id !== this.selected) continue;
      this.panel.querySelector("img")!.src = id === "prallhof" ? prall : id === "verladeplatz" ? dock : hof;
      this.panel.querySelector("h3")!.textContent = tr(course.name);
      this.panel.querySelector(".par")!.textContent =
        course.par === 1
          ? tr("Mit einem Schnipper parken")
          : fmt("Mit höchstens {par} Schnippern parken", "Park in {par} flicks or fewer", {
              par: course.par,
            });
      this.panel.querySelector(".auftragstext")!.textContent = tr(course.job);
      this.panel.querySelector(".rekord")!.textContent = played
        ? fmt("Bestmarke {best}", "Best {best}", { best })
        : tr("Keine Bestmarke");
      this.panel.querySelectorAll<HTMLElement>(".stern").forEach((el, i) => {
        el.dataset.earned = String(flags[i]);
        el.querySelector("b")!.textContent = flags[i] ? "★" : "☆";
        el.querySelector("i")!.textContent = flags[i]
          ? fmt(" verdient", " earned", {})
          : fmt(" offen", " available", {});
      });
    }
    this.board.querySelector(".gesamt")!.textContent = `★ ${total} / ${ids.length * 3}`;
    this.board
      .querySelector(".gesamt")!
      .setAttribute(
        "aria-label",
        fmt("{total} von {max} Sternen", "{total} of {max} stars", { total, max: ids.length * 3 }),
      );
  }
  open() {
    this.refresh();
    this.board.showModal();
    this.board.querySelector<HTMLElement>("h2")!.focus();
  }
  bind(select: (id: CourseId, round?: boolean) => void, open: () => CourseId) {
    const events = new AbortController(),
      options = { signal: events.signal };
    for (const stop of this.stops)
      stop.addEventListener("click", () => this.choose(stop.dataset.course as CourseId), options);
    let fromAtlas = false;
    const play = (id: CourseId, entry: "atlas" | "round" | "club" = "club") => {
      fromAtlas = entry === "atlas";
      this.choose(id);
      this.board.close();
      select(id, entry === "round");
      document.querySelector<HTMLElement>("#spielmenue summary")!.focus({ preventScroll: true });
    };
    const atlas = bindAtlas((id) => play(id, "atlas"), this.scores, events.signal);
    this.board
      .querySelector("#clubrunde-start")!
      .addEventListener("click", () => play("hof", "round"), options);
    this.panel.querySelector("#abschlag")!.addEventListener("click", () => play(this.selected), options);
    for (const el of document.querySelectorAll(".club-oeffnen"))
      el.addEventListener(
        "click",
        () => {
          const id = open();
          this.choose(id);
          this.open();
          atlas.remember(id);
          if (fromAtlas || this.selected !== id) atlas.open();
        },
        options,
      );
    onLanguage(() => this.refresh(), events.signal);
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
