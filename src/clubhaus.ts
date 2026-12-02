import { fmt, onLanguage, tr } from "./sprache";
import { bindAtlas } from "./weltatlas";
import courses from "./bahnen.json";
import { campaignStars, isUnlocked, unlockRequirement, type ClubScores, type CourseId } from "./bestmarke";
import { showCaromRecord, showCaromTotal } from "./carambolage-anzeige";
import { showPaints } from "./lackiererei-anzeige";
import hof from "./assets/hof-180.webp";
import dock from "./assets/verladeplatz-180.webp";
import prall from "./assets/prall-180.webp";

export class ClubBoard {
  private readonly board = document.querySelector<HTMLDialogElement>("#clubhaus")!;
  private readonly panel = document.querySelector<HTMLElement>("#bahninfo")!;
  private readonly stops = this.board.querySelectorAll<HTMLButtonElement>(".halt");
  private readonly scores: ClubScores;
  private selected: CourseId = "hof";
  private openAtlas: (id?: CourseId) => void = () => {};
  constructor(scores: ClubScores) {
    this.scores = scores;
  }
  choose(id: CourseId) {
    if (!Array.from(this.stops).some((stop) => stop.dataset.course === id)) return;
    this.selected = id;
    this.refresh();
  }
  private refresh() {
    const { earned: total, max } = campaignStars(this.scores);
    for (const stop of this.stops) {
      const id = stop.dataset.course as CourseId;
      const course = courses[id],
        { best, target } = this.scores.score(id);
      const played = Number.isFinite(best);
      const unlocked = isUnlocked(this.scores, id);
      const req = unlockRequirement(id);
      const flags = [played, best <= course.par, target];
      const count = flags.filter(Boolean).length;
      stop.classList.toggle("gesperrt", !unlocked);
      stop.setAttribute(
        "aria-label",
        fmt("{name}, {n} von 3 Sternen", "{name}, {n} of 3 stars", { name: tr(course.name), n: count }),
      );
      if (unlocked || !req) stop.removeAttribute("aria-description");
      else
        stop.setAttribute(
          "aria-description",
          fmt("Erst {name} abschließen", "Complete {name} first", { name: tr(courses[req].name) }),
        );
      stop.querySelector("span")!.textContent = tr(course.name);
      stop.setAttribute("aria-pressed", String(id === this.selected));
      if (id !== this.selected) continue;
      this.paintPanel({ id, played, unlocked, req, best, flags });
    }
    showCaromTotal(this.board.querySelector(".trickzahl")!);
    showPaints(this.board, total);
    this.board.querySelector(".gesamt")!.textContent = `★ ${total} / ${max}`;
    this.board
      .querySelector(".gesamt")!
      .setAttribute("aria-label", fmt("{total} von {max} Sternen", "{total} of {max} stars", { total, max }));
  }
  private paintPanel(info: {
    id: CourseId;
    played: boolean;
    unlocked: boolean;
    req: CourseId | undefined;
    best: number;
    flags: boolean[];
  }) {
    const { id, played, unlocked, req, best, flags } = info;
    const course = courses[id];
    this.panel.querySelector("img")!.src = id === "prallhof" ? prall : id === "verladeplatz" ? dock : hof;
    this.panel.querySelector("h3")!.textContent = tr(course.name);
    this.panel.querySelector(".par")!.textContent =
      course.par === 1
        ? tr("Mit einem Schnipper parken")
        : fmt("Mit höchstens {par} Schnippern parken", "Park in {par} flicks or fewer", { par: course.par });
    this.panel.querySelector(".auftragstext")!.textContent = tr(course.job);
    this.panel.querySelector(".rekord")!.textContent =
      !unlocked && req
        ? fmt("Gesperrt · Erst {name} abschließen", "Locked · Complete {name} first", {
            name: tr(courses[req].name),
          })
        : played
          ? fmt("Bestmarke {best}", "Best {best}", { best })
          : tr("Keine Bestmarke");
    showCaromRecord(this.panel, id);
    this.panel.querySelectorAll<HTMLElement>(".stern").forEach((el, i) => {
      el.dataset.earned = String(flags[i]);
      el.querySelector("b")!.textContent = flags[i] ? "★" : "☆";
      el.querySelector("i")!.textContent = flags[i]
        ? fmt(" verdient", " earned", {})
        : fmt(" offen", " available", {});
    });
    const playButton = this.panel.querySelector<HTMLButtonElement>("#abschlag")!;
    playButton.disabled = !unlocked;
    playButton.textContent =
      !unlocked && req
        ? fmt("Erst {name} abschließen", "Complete {name} first", { name: tr(courses[req].name) })
        : tr("Bahn spielen");
  }
  open(showAtlas = false, focusId?: CourseId) {
    if (focusId) this.choose(focusId);
    this.refresh();
    this.board.showModal();
    this.board.querySelector<HTMLElement>("h2")!.focus();
    if (showAtlas) this.openAtlas(focusId);
  }
  bind(select: (id: CourseId, round?: boolean) => void, open: () => CourseId) {
    const events = new AbortController(),
      options = { signal: events.signal };
    for (const stop of this.stops)
      stop.addEventListener("click", () => this.choose(stop.dataset.course as CourseId), options);
    let fromAtlas = false;
    const play = (id: CourseId, entry: "atlas" | "round" | "club" = "club") => {
      if (entry !== "round" && !isUnlocked(this.scores, id)) return;
      fromAtlas = entry === "atlas";
      this.choose(id);
      this.board.close();
      select(id, entry === "round");
      document.querySelector<HTMLElement>("#spielmenue summary")!.focus({ preventScroll: true });
    };
    const atlas = bindAtlas((id) => play(id, "atlas"), this.scores, events.signal);
    this.openAtlas = (id) => {
      if (id) atlas.remember(id);
      atlas.open();
    };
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
          atlas.remember(id);
          this.open(fromAtlas || this.selected !== id);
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
