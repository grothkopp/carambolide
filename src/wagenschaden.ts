// The comic shader and the approach sprite read the level every frame.
export const schaden = { stufe: 0, wucht: 0 };
export const SCHADEN_MAX = 6;
const JE_STUFE = 0.85;

export function schadenReset() {
  schaden.stufe = schaden.wucht = 0;
}

export function schadenHit(strength: number) {
  if (strength < 0.08 || schaden.stufe >= SCHADEN_MAX) return 0;
  schaden.wucht += Math.min(1, strength);
  const stufe = Math.min(SCHADEN_MAX, Math.floor(schaden.wucht / JE_STUFE));
  if (stufe === schaden.stufe) return 0;
  return (schaden.stufe = stufe);
}
