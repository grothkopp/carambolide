import { bindMapCue } from "./kartenhinweis";
import worlds from "./welten.json";
import courses from "./bahnen.json";
import desert from "./assets/clubkarte-hoch.webp";
import jungle from "./assets/karte-dschungel.webp";
import ice from "./assets/karte-eis.webp";
import city from "./assets/karte-stadt.webp";
import { earnedStars, isUnlocked, unlockRequirement, type ClubScores, type CourseId } from "./bestmarke";
import { fmt, tr } from "./sprache";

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
    btn.className = className;
    // A stop carries its number, and its course's name, which shows beside it on a large screen; a world's dot
    // draws itself.
    if (className === "halt") btn.append(String(i + 1), document.createElement("span"));
    btn.addEventListener("click", () => choose(i), { signal });
    parent.append(btn);
    return btn;
  });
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
    stop.dataset.course = b.id;
    stop.setAttribute("aria-label", tr(b.name));
    stop.querySelector("span")!.textContent = tr(b.name);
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
      const stars = earnedStars(scores.score(id), id);
      // As the old board's stops said it: how many of a course's stars are earned.
      stop.setAttribute("aria-description", fmt("{n} von 3 Sternen", "{n} of 3 stars", { n: stars }));
      stop.dataset.stars = stars > 0 ? "★".repeat(stars) : "";
    }
  });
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

// The world's map, and in the course panel the world's line, the course's tip and the world's life.
function paintMap(dialog: HTMLDialogElement, world: World, selected: number, scores: ClubScores) {
  const course = world.bahnen[selected];
  const art = dialog.querySelector<HTMLImageElement>(".weltkarte img")!;
  const src = maps[worlds.indexOf(world)];
  if (art.getAttribute("src") !== src) art.src = src;
  // On a large screen the whole map stands in the middle, over a dimmed and blurred copy of itself.
  dialog.querySelector<HTMLElement>(".kartenfenster")!.style.setProperty("--welt", `url("${src}")`);
  art.alt = tr(world.ort);
  dialog.querySelector(".weltlinie")!.textContent = tr(course.linie);
  dialog.querySelector(".weltleben")!.textContent = tr(world.leben);
  const worldStars = world.bahnen.reduce(
    (sum, b) => sum + (playable(b.id) ? earnedStars(scores.score(b.id), b.id) : 0),
    0,
  );
  // No-break spaces: the star count wraps as one piece (at 320 px its "15" had stood alone on a line).
  dialog.querySelector(".weltort")!.textContent =
    `${tr(world.ort)} · ★\u00a0${worldStars}\u00a0/\u00a0${world.bahnen.length * 3}`;
}

function bindNavigation(dialog: HTMLDialogElement, step: (delta: -1 | 1) => void, signal: AbortSignal) {
  const area = dialog.querySelector<HTMLElement>(".kartenfenster")!;
  let startX = 0,
    startY = 0,
    tracking = false;
  dialog.querySelector(".welt-links")!.addEventListener("click", () => step(-1), { signal });
  dialog.querySelector(".welt-rechts")!.addEventListener("click", () => step(1), { signal });
  // The page hears the keys: a world of locked stops disables the focused play button, and focus falls to the body.
  // The paint shop's radio group and the language list keep their own arrow keys.
  document.addEventListener(
    "keydown",
    (e) => {
      if (!dialog.open || (e.target as Element | null)?.closest?.("[role=radiogroup], select")) return;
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

// The menu's map of the worlds (`#clubhaus`): arrows, dots and swipes go from world to world, and a stop on the map
// chooses its course for the panel beside it (`choose`, `clubhaus.ts`).
export function bindAtlas(choose: (id: CourseId) => void, scores: ClubScores, signal: AbortSignal) {
  const dialog = document.querySelector<HTMLDialogElement>("#clubhaus")!;
  const mapEl = dialog.querySelector<HTMLElement>(".weltkarte")!;
  let index = 0,
    selected = 0;
  const pick = (i: number) => {
    const id = worlds[index].bahnen[i].id;
    if (playable(id)) choose(id);
  };
  const stops = makeButtons(mapEl, worlds[0].bahnen.length, pick, signal, "halt");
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
    pick(selected);
    focusStop();
  }
  bindNavigation(dialog, (d) => goToWorld(index + d), signal);
  // Where the map stands: the world and stop of a course.
  function remember(id: CourseId) {
    index = worlds.findIndex((world) => world.bahnen.some((b) => b.id === id));
    selected = worlds[index].bahnen.findIndex((b) => b.id === id);
  }
  function show() {
    delete mapEl.dataset.slide;
    draw();
    focusStop();
  }
  return { draw, show, remember };
}
