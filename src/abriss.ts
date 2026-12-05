// Six wrecks in one flick spell KAPUTT, one letter each.
const LETTERS = 6;
let zahl = 0;

export function abrissLaunch() {
  zahl = 0;
}

export function abrissHit() {
  const stufe = (zahl++ % LETTERS) + 1;
  return { stufe, kaputt: stufe === LETTERS };
}
