import worlds from "./welten.json";
import courses from "./bahnen.json";
import desert from "./assets/clubkarte-hoch.webp";
import jungle from "./assets/karte-dschungel.webp";
import ice from "./assets/karte-eis.webp";
import city from "./assets/karte-stadt.webp";
import type { CourseId } from "./bestmarke";

const maps = [desert, jungle, ice, city];
function mapStops(map: HTMLElement, choose: (i: number) => void, signal: AbortSignal) {
  return worlds[0].bahnen.map((_, i) => {
    const stop = document.createElement("button");
    stop.type = "button";
    stop.textContent = String(i + 1);
    stop.addEventListener("click", () => choose(i), { signal });
    map.append(stop);
    return stop;
  });
}
function placeStops(stops: HTMLButtonElement[], world: (typeof worlds)[number], selected: number) {
  world.bahnen.forEach((b, i) => {
    const stop = stops[i];
    stop.style.left = b.x + "%";
    stop.style.top = b.y + "%";
    stop.setAttribute("aria-label", b.name);
    stop.setAttribute("aria-pressed", String(i === selected));
  });
}
export function bindAtlas(play: (id: CourseId) => void, signal: AbortSignal) {
  const dialog = document.querySelector<HTMLDialogElement>("#weltatlas")!;
  const selector = dialog.querySelector("select")!;
  const map = dialog.querySelector<HTMLElement>(".weltkarte")!;
  const start = dialog.querySelector<HTMLButtonElement>(".atlas-start")!;
  const options = { signal };
  let index = 0,
    selected = 0;
  const stops = mapStops(
    map,
    (i) => {
      selected = i;
      draw();
    },
    signal,
  );
  function draw() {
    const world = worlds[index],
      course = world.bahnen[selected];
    const art = map.querySelector("img")!;
    art.src = maps[index];
    art.alt = world.ort;
    dialog.style.setProperty("--kartenbild", `url("${maps[index]}")`);
    dialog.querySelector("h3")!.textContent = course.name;
    dialog.querySelector(".weltlinie")!.textContent = course.linie;
    dialog.querySelector(".weltleben")!.textContent = world.leben;
    dialog.querySelector(".weltort")!.textContent = world.ort;
    start.disabled = !Object.hasOwn(courses, course.id);
    start.textContent = start.disabled ? "Bahn in Planung" : "Bahn spielen";
    placeStops(stops, world, selected);
  }
  worlds.forEach((w, i) => selector.add(new Option(w.name, String(i))));
  selector.addEventListener(
    "change",
    () => {
      index = selector.selectedIndex;
      selected = 0;
      draw();
    },
    options,
  );
  const launch = () => {
    dialog.close();
    play(worlds[index].bahnen[selected].id as CourseId);
  };
  start.addEventListener("click", launch, options);
  document.getElementById("atlas-oeffnen")!.addEventListener(
    "click",
    () => {
      draw();
      dialog.showModal();
    },
    options,
  );
  dialog.querySelector(".atlas-zurueck")!.addEventListener("click", () => dialog.close(), options);
}
