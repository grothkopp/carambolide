import { fmt, formatNumber, onLanguage, tr } from "./sprache";
import { bindAtlas, mapView } from "./weltatlas";
import courses from "./bahnen.json";
import {
  campaignStars,
  earnedStars,
  isUnlocked,
  nextUp,
  unlockRequirement,
  type ClubScores,
  type CourseId,
} from "./bestmarke";
import { showCaromRecord, showCaromTotal } from "./carambolage-anzeige";
import { showPaints } from "./lackiererei-anzeige";
import hof from "./assets/hof-180.webp";
import dock from "./assets/verladeplatz-180.webp";
import prall from "./assets/prall-180.webp";

const pictures: Partial<Record<CourseId, string>> = { hof, prallhof: prall, verladeplatz: dock };

export class ClubBoard {
  private readonly board = document.querySelector<HTMLDialogElement>("#clubhaus")!;
  private readonly panel = document.querySelector<HTMLElement>("#bahninfo")!;
  private readonly stops = this.board.querySelectorAll<HTMLButtonElement>(".halt");
  private readonly scores: ClubScores;
  private selected: CourseId = "hof";
  private openAtlas: (id?: CourseId) => void = () => {};
  private atlasAt: (id: CourseId) => void = () => {};
  constructor(scores: ClubScores) {
    this.scores = scores;
  }
  private onBoard(id: CourseId) {
    return Array.from(this.stops).some((stop) => stop.dataset.course === id);
  }
  choose(id: CourseId) {
    if (!this.onBoard(id)) return;
    this.selected = id;
    this.refresh();
  }
  // A course past the three stops shows in the panel with no stop pressed.
  resume() {
    this.selected = nextUp(this.scores) ?? "hof";
    this.atlasAt(this.selected);
    this.refresh();
  }
  private refresh() {
    const { earned: total, max } = campaignStars(this.scores);
    for (const stop of this.stops) {
      const id = stop.dataset.course as CourseId;
      const { course, unlocked, req, flags } = this.standing(id);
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
    }
    this.paintPanel();
    showCaromTotal(this.board.querySelector(".trickzahl")!);
    showPaints(this.board, total);
    this.board.querySelector(".gesamt")!.textContent = `★ ${total} / ${max}`;
    this.board
      .querySelector(".gesamt")!
      .setAttribute("aria-label", fmt("{total} von {max} Sternen", "{total} of {max} stars", { total, max }));
  }
  private standing(id: CourseId) {
    const course = courses[id],
      score = this.scores.score(id),
      stars = earnedStars(score, id);
    return {
      course,
      points: score.points,
      played: Number.isFinite(score.best),
      unlocked: isUnlocked(this.scores, id),
      req: unlockRequirement(id),
      flags: [stars > 0, stars > 1, stars > 2],
    };
  }
  private paintPanel() {
    const id = this.selected;
    const { course, points, played, unlocked, req, flags } = this.standing(id);
    const art = this.panel.querySelector("img")!,
      map = mapView(id);
    art.src = pictures[id] ?? map.src;
    art.style.objectPosition = pictures[id] ? "" : map.position;
    this.panel.classList.toggle("weiter", !this.onBoard(id));
    this.panel.querySelector("h3")!.textContent = tr(course.name);
    this.panel.querySelectorAll(".schwelle").forEach((el, i) => {
      el.textContent = fmt("{n} Punkte", "{n} points", { n: formatNumber(course.sterne[i]) });
    });
    this.panel.querySelector(".auftragstext")!.textContent = tr(course.job);
    this.panel.querySelector<HTMLElement>(".zughilfe")!.hidden = id !== "hof";
    this.panel.querySelector(".rekord")!.textContent =
      !unlocked && req
        ? // Short enough for one line beside the preview at 320 px: a second line pushed the panel over stop 1.
          fmt("Gesperrt · erst {name}", "Locked · {name} first", { name: tr(courses[req].name) })
        : played
          ? fmt("Bestwert {points} · Richtzahl {par}", "Best {points} · par {par}", {
              points: formatNumber(points),
              par: course.par,
            })
          : fmt("Richtzahl {par} · kein Bestwert", "Par {par} · no best yet", { par: course.par });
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
        ? fmt("Gesperrt", "Locked")
        : this.onBoard(id)
          ? tr("Bahn spielen")
          : fmt("Weiter", "Continue");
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
      fromAtlas = entry === "atlas" || !this.onBoard(id);
      this.choose(id);
      this.board.close();
      select(id, entry === "round");
      document.querySelector<HTMLElement>("#spielmenue summary")!.focus({ preventScroll: true });
    };
    const atlas = bindAtlas((id) => play(id, "atlas"), this.scores, events.signal);
    this.atlasAt = atlas.remember;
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
          if (this.onBoard(id)) this.choose(id);
          else this.resume();
          atlas.remember(id);
          this.open(fromAtlas || !this.onBoard(id));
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
