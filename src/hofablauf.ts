import { setText } from "./sprache";
import { MAX_SPEED } from "./zugpfeil";
import { caromHit } from "./carambolage";
import { abrissHit, abrissLaunch } from "./abriss";
import { kaputtHint, showKaputt } from "./abriss-anzeige";
import { streifen, type travel } from "./fahrweg";
import type { Course, Fixture } from "./hofplan";
import type { Holztransport } from "./holztransport";
import type { Pendelsteg } from "./pendelsteg";
import type { Eisbrecher } from "./eisbrecher";
import type { Sandgrube } from "./sandgrube";
import type { Verladung } from "./verladung";
import type { Stadthof } from "./stadthof";
import type { Karambol } from "./karambol";
import type { Auszeit } from "./auszeit";
import type { YardAudio } from "./hofklang";
import type { Hofkamera } from "./hofkamera";
import type { Blechspuren } from "./blechspuren";
import type { ScrapHeap } from "./schrott";
import type { SandTracks } from "./fahrspuren";
import type { ReliefSprite } from "./relief";
import { ausgang, type Fall, type Kunst } from "./skatepark";
import { dauer, kunstfahrt } from "./kunstfahrt";
import { wagenbild } from "./anlaufwagen";
import type { Polizei } from "./polizei";
import type { Missgeschick } from "./missgeschick";
import type { Anlauf } from "./anfahrten";

export type YardParts = {
  bahn: Anlauf;
  speed: number;
  police: Polizei;
  mishap: Missgeschick;
  car: ReliefSprite;
  objects: Fixture[];
  wear: Blechspuren;
  heaps: ScrapHeap[];
  target: ScrapHeap;
  tracks: SandTracks;
  view: Hofkamera;
  audio: YardAudio;
  fx: Karambol;
  beat: Auszeit;
  wood: Holztransport;
  ferry: Pendelsteg;
  ship: Eisbrecher;
  pit: Sandgrube;
  jump: Verladung;
  city: Stadthof;
  job: HTMLElement;
  note: HTMLElement;
  refund: () => void;
};

export function busyMechanisms(p: YardParts) {
  return (
    p.jump.latch.moving || p.pit.moving || p.wood.moving || p.ship.moving || p.city.moving || p.police.moving
  );
}

export function placeMechanisms(p: YardParts, course: Course, objects: Fixture[], height: number) {
  const baseline = height * 0.6;
  const hints = [
    p.pit.place(course, height),
    p.ferry.place(course, height),
    p.ship.place(course, objects, baseline),
    p.wood.place(course, height, objects),
    p.city.place(course, height),
    p.jump.place(p.car, course, objects, height),
  ];
  setText(p.note, hints.find(Boolean) ?? "");
  p.police.place(p.car.scene, p.bahn.polizei);
  setText(p.job, "X abräumen · 250 Punkte");
  abrissLaunch();
  showKaputt(0);
}

function wrecked(p: YardParts) {
  const hit = abrissHit();
  showKaputt(hit.stufe);
  p.audio.fx("carom", hit.stufe + 1);
  if (hit.stufe === 2 && !p.note.textContent && kaputtHint(false))
    setText(p.note, "6 Dinge in einem Schnipper zerlegt · der geht aufs Haus");
  if (hit.kaputt) {
    p.fx.combo.trick("kaputt");
    kaputtHint(true);
    p.refund();
    p.audio.fx("kaputt");
    p.view.kick(0, 1, 0.9);
    p.beat.hold(70);
    setText(p.note, "KAPUTT! Der Schnipper geht aufs Haus.");
  }
  return hit;
}

export function bam(p: YardParts, weich = false) {
  const hit = wrecked(p);
  p.fx.combo.trick("schrott");
  p.audio.hit(weich ? "kies" : "blech", weich ? 0.5 : 0.78);
  p.fx.smash(p.car.x, p.car.y, hit.kaputt ? 1.7 : 1);
}

export function triggerTarget(p: YardParts) {
  wrecked(p);
  p.fx.combo.trick("x");
  p.audio.hit("blech", 0.78);
  p.audio.fx("target");
  setText(p.job, "X geräumt.");
  const hint =
    p.wood.release() ||
    (p.ship.release() ? "Trosse los · Bug schwenkt" : "") ||
    (p.pit.release() ? "Keil gelöst · Kies rutscht" : "") ||
    (p.city.release() ? "Bühnenriegel gelöst · Rampe senkt sich" : "");
  if (hint) {
    p.fx.combo.trick("mechanik");
    setText(p.note, hint);
    p.audio.fx("chain");
    p.fx.chain(p.target.heap.x, p.target.heap.y);
    p.view.kick(0, 1, 0.8);
  } else p.fx.smash(p.target.heap.x, p.target.heap.y);
}

export function tickMechanisms(p: YardParts, delta: number) {
  p.police.tick(p, delta);
  p.view.lookAhead = p.jump.latch.lookAhead(p.car.x) + p.wood.lookAhead(p.car.x);
  if (p.jump.latch.tick(delta)) {
    setText(p.note, "Rampe frei · mit Schwung zum P");
    p.audio.hit("blech", 0.65);
  }
  const woodHint = p.wood.tick(delta);
  if (woodHint) setText(p.note, woodHint);
  if (p.ship.tick(delta)) setText(p.note, "Fahrrinne frei · zum P");
  if (p.pit.tick(delta)) setText(p.note, "Senke gefüllt · Kiesweg zum P frei");
  if (p.city.tick(delta)) {
    setText(p.note, "Rampe unten · über die Baugrube zum P");
    p.audio.hit("blech", 0.7);
    p.view.kick(0, 1, 0.7);
  }
}

// A wreck or a raised ramp takes the whole speed, so the stop shows as much as a bank does.
function ram(p: YardParts, next: ReturnType<typeof travel>, speed: number, word: boolean) {
  const hit = next.contact ?? { nx: -next.dx, ny: -next.dy },
    { nx, ny } = hit;
  const strength = (Math.abs(next.dx * nx + next.dy * ny) * speed) / MAX_SPEED;
  p.audio.hit(strength > 0.55 ? "crash" : "blech", 0.38 + 0.4 * strength);
  if (strength < 0.1) return;
  p.fx.ram({ x: p.car.x - nx * 11, y: p.car.y - ny * 11 }, hit, strength);
  if (word && strength > 0.3) p.fx.combo.trick("ramm");
  p.view.kick(-nx, -ny, 0.4 + strength);
  if (strength > 0.35) p.beat.hold(35 + 40 * strength);
}

function bank(p: YardParts, next: ReturnType<typeof travel>) {
  p.wear.impact(next.normalSpeed);
  const strength = next.normalSpeed / MAX_SPEED;
  p.audio.hit(strength > 0.6 ? "crash" : "bande", 0.28 + (0.55 * next.speed) / MAX_SPEED);
  if (next.contact) {
    const chain = next.speed > 0 ? caromHit(p.car.x, p.car.y, next.contact.nx, next.contact.ny) : 0;
    if (next.speed > 0) p.audio.fx("carom", chain);
    if (chain) p.fx.combo.trick("bande");
    p.fx.bankHit(p.car.x, p.car.y, next.contact.nx, next.contact.ny, strength);
    p.view.kick(-next.contact.nx, -next.contact.ny, strength);
    if (strength > 0.5) p.beat.hold(15 + 45 * strength);
  }
  for (const heap of p.heaps) heap.beginPass();
  p.tracks.rebound(p.car, next.heading);
}

// A plank piece gives way and leaves the course until the next restart; the other piece stays.
function durchbruch(p: YardParts, next: ReturnType<typeof travel>) {
  const stueck = next.contact?.object.bruch;
  for (let i = p.objects.length - 1; i >= 0; i--) if (p.objects[i].bruch === stueck) p.objects.splice(i, 1);
  if (stueck) p.wear.zaun.brechen(stueck);
  p.fx.combo.trick("abkuerzung");
  p.audio.hit("blech", 0.9);
  p.fx.smash(p.car.x, p.car.y, 1.4);
  if (next.contact) p.view.kick(-next.contact.nx, -next.contact.ny, 0.9);
  p.beat.hold(60);
}

// Into the passage: the car vanishes, the world holds while it passes through, and it comes out of the other
// mouth straight across, still heading the way it went in.
function einfahrt(p: YardParts, next: ReturnType<typeof travel>) {
  const tor = next.contact?.object.tor;
  if (!tor) return;
  p.car.setSink(1);
  p.car.setPosition(p.car.x + tor.ux * tor.weit, p.car.y + tor.uy * tor.weit);
  p.fx.combo.trick("abkuerzung");
  p.audio.hit("kies", 0.4);
  p.beat.hold(900);
}

// What the car does at a skatepark element other than its trick: a hop scores a jump, a fall is a bail that
// dents the car, rolling back out of the loop scores nothing.
const FEHLGANG = {
  rolle: "Zu wenig Schwung für die Rolle · Abflug",
  looping: "Zu langsam für den Looping · Abflug",
} as const;
function fehlgang(p: YardParts, k: Kunst, f: Fall) {
  if (f === "hopser") p.fx.combo.trick("sprung");
  if (f === "zurueck") setText(p.note, "Zu langsam für den Looping · rollt zurück");
  if (f !== "sturz" || k.art === "steilkurve") return;
  p.fx.combo.bail();
  p.wear.dent(0.45);
  p.audio.hit("crash", 0.75);
  p.view.kick(0, 1, 0.5);
  setText(p.note, FEHLGANG[k.art]);
}

// A skatepark element: the car comes out where its trick or its fall puts it at once; while the world holds, a
// stand-in takes the way with height and roll, and the car stays hidden until the first step after.
function kunststueck(p: YardParts, next: ReturnType<typeof travel>) {
  const k = next.contact?.object.kunst,
    f = "fall" in next ? next.fall : undefined;
  if (!k || !f) return;
  const von = { x: p.car.x, y: p.car.y },
    aus = ausgang(k, von, { x: Math.cos(p.car.rotation), y: Math.sin(p.car.rotation) }, f);
  p.car.setPosition(aus.x, aus.y).setRotation(aus.richtung);
  if (f === "kunst") p.fx.combo.trick(k.art);
  else fehlgang(p, k, f);
  p.audio.fx("jump");
  p.beat.hold(dauer(k.art, f));
  if (!p.beat.pausing) return;
  p.car.setSink(1);
  kunstfahrt(p.car.scene, p.view, wagenbild(p.car.scene), k, [von, aus, f]);
}

function abkuerzen(p: YardParts, next: ReturnType<typeof travel>) {
  // The first step after a drive-through shows the car again.
  if (p.car.sink === 1 && !p.beat.falling) p.car.setSink(0);
  if (next.event === "durchbruch") durchbruch(p, next);
  else if (next.event === "einfahrt") einfahrt(p, next);
  else if (next.event === "kunst") kunststueck(p, next);
}

export function handleStep(p: YardParts, next: ReturnType<typeof travel>, speed: number, wasAir: boolean) {
  if (next.event === "solid" && p.mishap.frisch(p.car)) streifen(next, speed);
  abkuerzen(p, next);
  if (!wasAir && p.car.altitude > 4) {
    p.audio.fx("jump");
    p.fx.combo.trick("sprung");
  }
  if (next.event === "bank") bank(p, next);
  if (next.event === "streif") p.tracks.rebound(p.car, next.heading);
  if (next.event === "raised") setText(p.note, "Rampe oben · erst die Busflanke anstoßen");
  const bus = p.jump.latch.hit(next.contact);
  if (bus) {
    p.fx.combo.trick("mechanik");
    setText(p.note, "Bus rutscht · Rampe fällt");
    p.audio.fx("chain");
    p.fx.chain(p.car.x, p.car.y);
    p.view.kick(1, 0, 0.85);
  }
  if (next.event === "solid") p.wear.dent(0.45);
  if (next.event === "solid" || next.event === "raised") ram(p, next, speed, !bus);
}
