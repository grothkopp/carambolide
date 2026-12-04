const wort = document.querySelector<HTMLElement>("#kaputt");

const key = "restwert:kaputt-hinweis";

// The rule shows beside the first wrecks, three times at most, and never after a first KAPUTT.
export function kaputtHint(done: boolean) {
  try {
    const shown = Number(localStorage.getItem(key)) || 0;
    if (shown >= 3) return false;
    localStorage.setItem(key, String(done ? 3 : shown + 1));
    return !done;
  } catch {
    // Without storage the menu still explains it.
    return false;
  }
}

export function showKaputt(stufe: number) {
  if (!wort) return;
  wort.dataset.stufe = String(stufe);
  for (const [i, el] of [...wort.children].entries()) el.classList.toggle("an", i < stufe);
}
