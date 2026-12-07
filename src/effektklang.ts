// The accents are synthesized: a few oscillator notes each, scheduled on the Web Audio clock.
const FANFARE = {
  finale: { form: "triangle", noten: [523, 659, 784, 1046], takt: 0.11, laut: 0.1 },
  kaputt: { form: "square", noten: [392, 523, 659, 784, 1046, 1318], takt: 0.06, laut: 0.05 },
} as const;

type Ton = (type: OscillatorType, freq: [number, number], time: [number, number], vol?: number) => void;

// A combo that counts rings up like a till: one quick note per trick in it, climbing, then a bell.
function kasse(tone: Ton, tricks: number) {
  const n = Math.min(Math.max(tricks, 1), 6);
  for (let i = 0; i < n; i++) {
    const f = 784 * 2 ** ([0, 2, 4, 7, 9, 12][i] / 12);
    tone("square", [f, f], [i * 0.05, 0.07], 0.03);
  }
  tone("sine", [2093, 2093], [n * 0.05, 0.5], 0.08);
  tone("sine", [3136, 3136], [n * 0.05, 0.32], 0.035);
}

function tonfolge(ctx: AudioContext, ziel: AudioNode): Ton {
  const now = ctx.currentTime;
  return (type, freq, time, vol = 0.08) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq[0], now + time[0]);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq[1]), now + time[0] + time[1]);
    gain.gain.setValueAtTime(0.001, now + time[0]);
    gain.gain.linearRampToValueAtTime(vol, now + time[0] + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + time[0] + time[1]);
    osc.connect(gain).connect(ziel);
    osc.start(now + time[0]);
    osc.stop(now + time[0] + time[1] + 0.02);
  };
}

export function playFx(ctx: AudioContext, kind: string, step: number, ziel: AudioNode = ctx.destination) {
  const tone = tonfolge(ctx, ziel);
  if (kind === "kombo") kasse(tone, step);
  else akzent(tone, kind, step);
}

function akzent(tone: Ton, kind: string, step: number) {
  if (kind === "target") {
    tone("triangle", [587, 620], [0, 0.11], 0.1);
    tone("triangle", [880, 910], [0.09, 0.18], 0.11);
  } else if (kind === "carom") {
    // Each further bank climbs a whole tone, capped an octave and a half up.
    const f = 523 * 2 ** (Math.min(step - 2, 9) / 6);
    tone("triangle", [f, f * 1.01], [0, 0.16], 0.09);
    tone("sine", [f * 1.5, f * 1.5], [0.03, 0.2], 0.05);
  } else if (kind === "jump") tone("triangle", [190, 440], [0, 0.18], 0.07);
  else if (kind === "splash") tone("sine", [390, 110], [0, 0.22], 0.09);
  else if (kind === "pit") tone("sawtooth", [145, 58], [0, 0.19], 0.07);
  else if (kind === "chain") {
    tone("sawtooth", [125, 68], [0, 0.28], 0.09);
    tone("triangle", [260, 160], [0.06, 0.2], 0.08);
  } else if (kind in FANFARE) {
    const { form, noten, takt, laut } = FANFARE[kind as keyof typeof FANFARE];
    for (const [i, f] of noten.entries())
      tone(form, [f, f * 1.01], [i * takt, takt * (i < noten.length - 1 ? 1.3 : 3.8)], laut);
  } else if (kind === "pickup") {
    for (const d of [0, 0.16]) {
      tone("sawtooth", [370, 366], [d, 0.11], 0.05);
      tone("sawtooth", [466, 462], [d, 0.11], 0.045);
    }
  } else {
    tone("sawtooth", [415, 405], [0, 0.14], 0.055);
    tone("sawtooth", [523, 515], [0, 0.14], 0.045);
  }
}
