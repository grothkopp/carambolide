const WORT = "KAPUTT";
let zahl = 0;

export function abrissLaunch() {
  zahl = 0;
}

export function abrissHit() {
  const stufe = (zahl++ % WORT.length) + 1;
  const kaputt = stufe === WORT.length;
  return { stufe, kaputt, wort: kaputt ? WORT + "!" : WORT.slice(0, stufe) };
}
