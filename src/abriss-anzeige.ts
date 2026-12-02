const wort = document.querySelector<HTMLElement>("#kaputt");

export function showKaputt(stufe: number) {
  if (!wort) return;
  wort.dataset.stufe = String(stufe);
  for (const [i, el] of [...wort.children].entries()) el.classList.toggle("an", i < stufe);
}
