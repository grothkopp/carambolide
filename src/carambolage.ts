import courses from "./bahnen.json" with { type: "json" };

// A carambolage counts the banks one flick touches while the car keeps rolling.
export const BADGE_AT = 3;
// One place on a bank counts once per flick: a car swinging between the same two rails is no carambolage.
const FRESH = 48,
  seen = new Float32Array(4 * 16);
type CourseId = keyof typeof courses;
const ids = Object.keys(courses) as CourseId[];
const state = { id: ids[0], chain: 0, round: 0, call: 0, seen: 0 };
const memory = new Map<CourseId, number>();
const key = (id: CourseId) => `restwert:carambolage:${id}`;

export function caromBest(id: CourseId) {
  let best = memory.get(id) ?? 0;
  try {
    const stored = Number(localStorage.getItem(key(id)));
    if (Number.isSafeInteger(stored) && stored > best) best = stored;
  } catch {
    // The round keeps its own record when storage is unavailable.
  }
  memory.set(id, best);
  return best;
}

export function caromBadges() {
  return ids.filter((id) => caromBest(id) >= BADGE_AT).length;
}

export function caromLaunch() {
  state.chain = 0;
  state.call = 0;
  state.seen = 0;
}

export function caromRound() {
  caromLaunch();
  state.round = 0;
}

// The scene announces each course it places, also on a restart.
export function caromCourse(course: { name: string }) {
  state.id = ids.find((id) => courses[id].name === course.name) ?? state.id;
  caromRound();
}

// The car's place and the bank's normal at the contact. A repeat returns 0 and leaves the chain alone.
export function caromHit(x: number, y: number, nx: number, ny: number) {
  for (let i = 0; i < state.seen; i += 4)
    if (Math.hypot(x - seen[i], y - seen[i + 1]) < FRESH && nx * seen[i + 2] + ny * seen[i + 3] > 0.5)
      return 0;
  if (state.seen < seen.length) {
    seen[state.seen++] = x;
    seen[state.seen++] = y;
    seen[state.seen++] = nx;
    seen[state.seen++] = ny;
  }
  const id = state.id;
  state.call = ++state.chain;
  state.round = Math.max(state.round, state.chain);
  if (state.chain > caromBest(id)) {
    memory.set(id, state.chain);
    try {
      localStorage.setItem(key(id), String(state.chain));
    } catch {
      // Keep the record for this visit.
    }
  }
  return state.chain;
}

// Each hit is announced once, by the effect that draws it.
export function caromCall() {
  const chain = state.call;
  state.call = 0;
  return chain;
}

export const caromRoundBest = () => state.round;

export function caromWord(chain: number, double: string) {
  if (chain < 2) return "";
  if (chain === 2) return double;
  if (chain === 3) return "CARAMBOLAGE!";
  return chain < 6 ? `${chain}× CARAMBOLAGE!` : `${chain}× CARAMBOLIDE!`;
}
