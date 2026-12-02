import { kartentexte } from "./kartentexte";
import { spielmeldungen } from "./spielmeldungen";

type Language = "en" | "de";
type Source = string | (() => string);
const key = "carambolet:language";
const changes = new EventTarget();
const bindings = new WeakMap<Element, Source>();
const choices = document.querySelectorAll<HTMLSelectElement>("[data-language]");
const words: Record<string, string> = {
  ...kartentexte,
  ...spielmeldungen,
  "Bahn in Planung": "Coming soon",
  "Keine Bestmarke": "No personal best yet",
  "Mit einem Schnipper parken": "Park in one flick",
};
let language: Language = "en";
try {
  if (localStorage.getItem(key) === "de") language = "de";
} catch {
  // A blocked storage area still permits switching language for this visit.
}

export function tr(german: string) {
  return language === "en" ? (words[german] ?? german) : german;
}

export function fmt(german: string, english: string, values: Record<string, string | number> = {}) {
  return (language === "en" ? english : german).replace(/\{(\w+)\}/g, (token, k: string) =>
    Object.hasOwn(values, k) ? String(values[k]) : token,
  );
}

export function setText(el: Element, source: Source) {
  if (!bindings.has(el)) el.setAttribute("data-localized", "");
  bindings.set(el, source);
  el.textContent = typeof source === "function" ? source() : tr(source);
}

export function onLanguage(callback: () => void, signal: AbortSignal) {
  changes.addEventListener("change", callback, { signal });
}

const attributes: Array<() => void> = [];
function applyLanguage() {
  document.documentElement.lang = language;
  for (const select of choices) select.value = language;
  for (const el of document.querySelectorAll("[data-localized]")) {
    const source = bindings.get(el);
    if (source !== undefined) setText(el, source);
  }
  for (const update of attributes) update();
  changes.dispatchEvent(new Event("change"));
}

export function setupLanguage() {
  for (const el of document.querySelectorAll<HTMLElement>("[data-de]")) {
    const de = el.dataset.de!;
    const en = el.textContent!;
    words[de] = en;
    setText(el, () => fmt(de, en));
  }
  for (const [data, attr] of [
    ["data-de-label", "aria-label"],
    ["data-de-alt", "alt"],
  ]) {
    for (const el of document.querySelectorAll(`[${data}]`)) {
      const de = el.getAttribute(data)!;
      const en = el.getAttribute(attr)!;
      attributes.push(() => el.setAttribute(attr, fmt(de, en)));
    }
  }
  for (const select of choices) {
    select.addEventListener("change", () => {
      language = select.value === "de" ? "de" : "en";
      try {
        localStorage.setItem(key, language);
      } catch {
        // Keep the new setting in memory.
      }
      applyLanguage();
    });
  }
  applyLanguage();
}
