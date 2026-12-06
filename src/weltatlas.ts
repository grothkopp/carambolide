import { bindMapCue } from "./kartenhinweis";
import worlds from "./welten.json";
import courses from "./bahnen.json";
import desert from "./assets/clubkarte-hoch.webp";
import jungle from "./assets/karte-dschungel.webp";
import ice from "./assets/karte-eis.webp";
import city from "./assets/karte-stadt.webp";
import { earnedStars, isUnlocked, unlockRequirement, type ClubScores, type CourseId } from "./bestmarke";
import { fmt, formatNumber, onLanguage, tr } from "./sprache";

const maps = [desert, jungle, ice, city];
type World = (typeof worlds)[number];
const playable = (id: string): id is CourseId => Object.hasOwn(courses, id);

function makeButtons(
  parent: HTMLElement,
  count: number,
  choose: (i: number) => void,
  signal: AbortSignal,
  className = "",
) {
  return Array.from({ length: count }, (_, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    if (className) btn.className = className;
    else btn.textContent = String(i + 1);
    btn.addEventListener("click", () => choose(i), { signal });
    parent.append(btn);
    return btn;
  });
}

// The map around a course, for a picture that crops to its frame.
export function mapView(id: CourseId) {
  const index = worlds.findIndex((world) => world.bahnen.some((b) => b.id === id)),
    stop = worlds[index].bahnen.find((b) => b.id === id)!;
  return { src: maps[index], position: `${stop.x}% ${stop.y}%` };
}

function lockHint(id: CourseId) {
  const req = unlockRequirement(id);
  return req ? fmt("Erst {name} abschließen", "Complete {name} first", { name: tr(courses[req].name) }) : "";
}

function placeStops(stops: HTMLButtonElement[], world: World, selected: number, scores: ClubScores) {
  world.bahnen.forEach((b, i) => {
    const stop = stops[i];
    stop.style.left = b.x + "%";
    stop.style.top = b.y + "%";
    stop.setAttribute("aria-label", tr(b.name));
    stop.setAttribute("aria-pressed", String(i === selected));
    if (!playable(b.id)) {
      stop.classList.add("geplant");
      stop.classList.remove("gesperrt");
      stop.setAttribute("aria-description", tr("Bahn in Planung"));
      stop.dataset.stars = "";
      return;
    }
    const id = b.id;
    const unlocked = isUnlocked(scores, id);
    stop.classList.remove("geplant");
    stop.classList.toggle("gesperrt", !unlocked);
    if (!unlocked) {
      stop.setAttribute("aria-description", lockHint(id));
      stop.dataset.stars = "";
    } else {
      stop.removeAttribute("aria-description");
      const stars = earnedStars(scores.score(id), id);
      stop.dataset.stars = stars > 0 ? "★".repeat(stars) : "";
    }
  });
}

function standing(scores: ClubScores, id: CourseId) {
  if (!isUnlocked(scores, id)) {
    const req = unlockRequirement(id);
    return req
      ? fmt("Gesperrt · Erst {name} abschließen", "Locked · Complete {name} first", {
          name: tr(courses[req].name),
        })
      : "";
  }
  const score = scores.score(id),
    par = courses[id].par;
  const best = Number.isFinite(score.best)
    ? fmt(" · Bestwert {n}", " · Best {n}", { n: formatNumber(score.points) })
    : "";
  return (
    fmt("★ {stars} / 3 · Richtzahl {par}", "★ {stars} / 3 · Par {par}", {
      stars: earnedStars(score, id),
      par,
    }) + best
  );
}

function paintWorldNav(dialog: HTMLDialogElement, dots: HTMLButtonElement[], index: number) {
  const prevBtn = dialog.querySelector<HTMLButtonElement>(".welt-links")!;
  const nextBtn = dialog.querySelector<HTMLButtonElement>(".welt-rechts")!;
  const prevWorld = worlds[index - 1],
    nextWorld = worlds[index + 1];
  prevBtn.hidden = !prevWorld;
  nextBtn.hidden = !nextWorld;
  if (prevWorld) {
    prevBtn.querySelector("span")!.textContent = tr(prevWorld.name);
    prevBtn.setAttribute("aria-label", `${tr("Vorherige Welt")}: ${tr(prevWorld.name)}`);
  }
  if (nextWorld) {
    nextBtn.querySelector("span")!.textContent = tr(nextWorld.name);
    nextBtn.setAttribute("aria-label", `${tr("Nächste Welt")}: ${tr(nextWorld.name)}`);
  }
  dialog.querySelector(".welt-titel")!.textContent = tr(worlds[index].name);
  dots.forEach((dot, i) => {
    dot.setAttribute("aria-pressed", String(i === index));
    dot.setAttribute("aria-label", tr(worlds[i].name));
  });
}

function paintMap(dialog: HTMLDialogElement, world: World, selected: number, scores: ClubScores) {
  const course = world.bahnen[selected];
  const art = dialog.querySelector("img")!;
  const src = maps[worlds.indexOf(world)];
  if (art.getAttribute("src") !== src) art.src = src;
  art.alt = tr(world.ort);
  dialog.querySelector("h3")!.textContent = tr(course.name);
  dialog.querySelector(".weltlinie")!.textContent = tr(course.linie);
  dialog.querySelector(".weltleben")!.textContent = tr(world.leben);
  const worldStars = world.bahnen.reduce(
    (sum, b) => sum + (playable(b.id) ? earnedStars(scores.score(b.id), b.id) : 0),
    0,
  );
  // No-break spaces: the star count wraps as one piece (at 320 px its "15" had stood alone on a line).
  dialog.querySelector(".weltort")!.textContent =
    `${tr(world.ort)} · ★\u00a0${worldStars}\u00a0/\u00a0${world.bahnen.length * 3}`;
  const start = dialog.querySelector<HTMLButtonElement>(".atlas-start")!;
  const id = playable(course.id) ? course.id : undefined;
  const unlocked = Boolean(id && isUnlocked(scores, id));
  start.disabled = !unlocked;
  start.textContent = !id ? tr("Bahn in Planung") : !unlocked ? lockHint(id) : tr("Bahn spielen");
  dialog.querySelector(".atlas-wertung")!.textContent = id ? standing(scores, id) : "";
}

function bindNavigation(dialog: HTMLDialogElement, step: (delta: -1 | 1) => void, signal: AbortSignal) {
  const area = dialog.querySelector<HTMLElement>(".kartenfenster")!;
  let startX = 0,
    startY = 0,
    tracking = false;
  dialog.querySelector(".welt-links")!.addEventListener("click", () => step(-1), { signal });
  dialog.querySelector(".welt-rechts")!.addEventListener("click", () => step(1), { signal });
  // The page hears the keys: a world of locked stops disables the focused play button, and focus falls to the body.
  document.addEventListener(
    "keydown",
    (e) => {
      if (!dialog.open) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    },
    { signal },
  );
  area.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch" || !e.isPrimary) return;
      startX = e.clientX;
      startY = e.clientY;
      tracking = true;
    },
    { signal },
  );
  area.addEventListener(
    "pointerup",
    (e) => {
      if (!tracking || e.pointerType !== "touch") return;
      tracking = false;
      const dx = e.clientX - startX,
        dy = e.clientY - startY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    },
    { signal },
  );
  area.addEventListener("pointercancel", () => (tracking = false), { signal });
}

function bindExit(
  dialog: HTMLDialogElement,
  selection: () => string,
  scores: ClubScores,
  play: (id: CourseId) => void,
  signal: AbortSignal,
) {
  const launch = (closeOnLocked: boolean) => {
    const id = selection();
    if (!playable(id) || !isUnlocked(scores, id)) {
      if (closeOnLocked) dialog.close();
      return;
    }
    dialog.close();
    play(id);
  };
  dialog.addEventListener(
    "cancel",
    (e) => {
      e.preventDefault();
      launch(true);
    },
    { signal },
  );
  dialog.querySelector(".atlas-start")!.addEventListener("click", () => launch(false), { signal });
  dialog.querySelector(".atlas-hauptmenue")!.addEventListener("click", () => dialog.close(), { signal });
}

export function bindAtlas(play: (id: CourseId) => void, scores: ClubScores, signal: AbortSignal) {
  const dialog = document.querySelector<HTMLDialogElement>("#weltatlas")!;
  const mapEl = dialog.querySelector<HTMLElement>(".weltkarte")!;
  let index = 0,
    selected = 0;
  const stops = makeButtons(mapEl, worlds[0].bahnen.length, (i) => ((selected = i), draw()), signal);
  const dots = makeButtons(
    dialog.querySelector(".welt-punkte")!,
    worlds.length,
    (i) => goToWorld(i),
    signal,
    "welt-punkt",
  );
  const cue = bindMapCue(dialog.querySelector(".kartenfenster")!, stops, signal);
  function draw() {
    paintWorldNav(dialog, dots, index);
    paintMap(dialog, worlds[index], selected, scores);
    placeStops(stops, worlds[index], selected, scores);
    cue();
  }
  function focusStop() {
    stops[selected].scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    cue();
  }
  function goToWorld(next: number) {
    if (next < 0 || next >= worlds.length || next === index) return;
    const dir = next > index ? "next" : "prev";
    index = next;
    const open = worlds[index].bahnen.filter((b) => playable(b.id) && isUnlocked(scores, b.id));
    const fresh = open.find((b) => playable(b.id) && !Number.isFinite(scores.score(b.id).best));
    selected = Math.max(0, worlds[index].bahnen.indexOf(fresh ?? open[0]));
    delete mapEl.dataset.slide;
    if (mapEl.offsetWidth >= 0) mapEl.dataset.slide = dir;
    draw();
    focusStop();
  }
  bindNavigation(dialog, (d) => goToWorld(index + d), signal);
  onLanguage(() => {
    if (dialog.open) draw();
  }, signal);
  bindExit(dialog, () => worlds[index].bahnen[selected].id, scores, play, signal);
  function remember(id: CourseId) {
    index = worlds.findIndex((world) => world.bahnen.some((b) => b.id === id));
    selected = worlds[index].bahnen.findIndex((b) => b.id === id);
  }
  function open() {
    delete mapEl.dataset.slide;
    draw();
    dialog.showModal();
    focusStop();
  }
  document.getElementById("atlas-oeffnen")!.addEventListener("click", open, { signal });
  return { open, remember };
}
