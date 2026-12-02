import wagen from "./assets/anfahrtsbild-wagen.webp";
import { caromBadges } from "./carambolage";
import { LACKE, lackId, lackOffen, lackWaehlen, type Lack } from "./lackiererei";
import { fmt } from "./sprache";
import { umlackieren } from "./wagenlack";

const bild = new Image();
bild.src = wagen;
const FRAME = 6;

// The previews are images: the page keeps the game's canvas as its only one.
function vorschau(lack: Lack) {
  const img = document.createElement("img");
  img.alt = "";
  const zeichne = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const g = canvas.getContext("2d", { willReadFrequently: true })!,
      spalten = Math.floor(bild.width / 96);
    g.drawImage(bild, (FRAME % spalten) * 96, Math.floor(FRAME / spalten) * 96, 96, 96, 0, 0, 96, 96);
    if (lack.id !== "hof")
      umlackieren(
        g,
        96,
        96,
        [1, 3, 5].map((i) => parseInt(lack.farbe.slice(i, i + 2), 16) / 255),
      );
    img.src = canvas.toDataURL();
  };
  if (bild.complete && bild.width) zeichne();
  else bild.addEventListener("load", zeichne, { once: true });
  return img;
}

function bedarf(lack: Lack) {
  const name = fmt(lack.de, lack.en, {});
  return lack.tricks
    ? fmt("{name} · ab {n} ◆", "{name} · from {n} ◆", { name, n: lack.tricks })
    : fmt("{name} · ab {n} ★", "{name} · from {n} ★", { name, n: lack.sterne });
}

// The paint shop on the course board: stars and carambolage badges open the cans.
export function showPaints(board: HTMLElement, sterne: number) {
  const tricks = caromBadges(),
    box = board.querySelector<HTMLElement>("#lackiererei")!,
    name = box.querySelector<HTMLElement>(".lackname")!;
  const knoepfe = LACKE.map((lack) => {
    const knopf = document.createElement("button"),
      offen = lackOffen(lack, sterne, tricks);
    knopf.type = "button";
    knopf.className = "lack";
    knopf.dataset.lack = lack.id;
    knopf.dataset.offen = String(offen);
    const bild = document.createElement("span");
    bild.className = "lackbild";
    bild.style.background = `color-mix(in srgb, ${lack.farbe} 34%, #241f2b)`;
    bild.append(vorschau(lack));
    knopf.setAttribute("role", "radio");
    knopf.setAttribute("aria-checked", String(lack.id === lackId()));
    knopf.setAttribute("aria-label", offen ? fmt(lack.de, lack.en, {}) : bedarf(lack));
    knopf.append(bild);
    knopf.addEventListener("click", () => {
      if (lack.id === lackId()) box.classList.toggle("offen");
      else if (lackWaehlen(lack.id, sterne, tricks)) showPaints(board, sterne);
      else name.textContent = bedarf(lack);
    });
    return knopf;
  });
  box.classList.remove("offen");
  box.querySelector(".lacke")!.replaceChildren(...knoepfe);
  const aktuell = LACKE.find((lack) => lack.id === lackId())!;
  name.textContent = fmt("Lack: {name}", "Paint: {name}", { name: fmt(aktuell.de, aktuell.en, {}) });
}
