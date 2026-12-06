// Shaders of the live-lit studies (`livelicht.ts`). Space is metric: x to the right, y down the screen along the
// ground (stretched by 1 / 0.78, as the view foreshortens it), z up; `raum` turns a ground point in game units and a
// height in metres into it. The camera looks along -BLICK.
export const RAUM = `
const float M = 0.136986, STAUCH = 0.78, STEIG = 4.568, HMAX = 24.;
const vec3 BLICK = vec3(0., 0.6258, 0.78);
vec3 raum(vec2 g, float z){ return vec3(g.x * M, g.y * M / STAUCH, z); }
vec2 boden(vec3 p){ return vec2(p.x / M, p.y * STAUCH / M); }
`;

// The light itself: street lamps, the car's headlights and tail lights, a little cold sky. Shadows come from a
// height map of the ground plan, marched towards each light, and from the car as a box.
export const LICHT = `
uniform sampler2D grundriss;
uniform vec4 karte;
uniform vec3 lampen[16];
uniform int zahl;
uniform vec4 wagen;
uniform float selbst;
const vec3 NATRIUM = vec3(1., .55, .19);

float hoehe(vec3 p){ return texture(grundriss, (boden(p) - karte.xy) / karte.zw).r * HMAX; }

float schatten(vec3 p, vec3 l){
  // Each pixel starts its steps a little differently, which turns the steps' bands into fine grain.
  float s = 1., wackel = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  for (int i = 1; i <= 14; i++) {
    float t = float(i) / 15.;
    vec3 q = mix(p, l, t * t + wackel * (2. * t + 1.) / 225.);
    // The lantern a lamp hangs in does not shade its own light.
    if (distance(q.xy, l.xy) < .55) break;
    s = min(s, clamp((q.z - hoehe(q)) / .22 + 1., 0., 1.));
  }
  return s;
}

// The car, a box 4.4 by 2.3 by 1.5 m: does the way from p to l pass through it?
float wagenschatten(vec3 p, vec3 l){
  if (selbst > .5) return 1.;
  vec2 vor = normalize(vec2(wagen.z, wagen.w / STAUCH));
  vec3 c = raum(wagen.xy, .75);
  mat3 dreh = mat3(vec3(vor, 0.), vec3(-vor.y, vor.x, 0.), vec3(0., 0., 1.));
  vec3 o = (p - c) * dreh, d = (l - p) * dreh, halb = vec3(2.2, 1.15, .75);
  vec3 a = (-halb - o) / d, b = (halb - o) / d;
  vec3 nah = min(a, b), fern = max(a, b);
  float ein = max(max(nah.x, nah.y), nah.z), aus = min(min(fern.x, fern.y), fern.z);
  return ein < aus && aus > 0. && ein < 1. ? .12 : 1.;
}

float glanz(vec3 n, vec3 l, float rauh){
  vec3 h = normalize(l + BLICK);
  float a = max(rauh, .1), a2 = a * a * a * a, nh = max(dot(n, h), 0.), d = nh * nh * (a2 - 1.) + 1.;
  return min(a2 / (3.14159 * d * d) * .035, 4.);
}

vec3 licht(vec3 p, vec3 n, vec3 farbe, float rauh, float ao){
  vec3 frei = p + n * .3;
  vec3 c = farbe * vec3(.07, .12, .18) * ao;
  for (int i = 0; i < 16; i++) {
    if (i >= zahl) break;
    vec3 l = raum(lampen[i].xy, lampen[i].z), d = l - p;
    float weit = length(d);
    if (weit > 24.) continue;
    d /= weit;
    float nl = max(dot(n, d), 0.), kraft = 1. / (1. + weit * weit * .06) * smoothstep(24., 10., weit);
    if (nl * kraft < .002) continue;
    float s = schatten(frei, l) * wagenschatten(frei, l);
    c += (farbe + glanz(n, d, rauh)) * nl * NATRIUM * 6.5 * kraft * s;
  }
  // Headlights: one warm beam from the nose, falling off with distance and towards its edge.
  vec2 vor = normalize(vec2(wagen.z, wagen.w / STAUCH));
  vec3 nase = raum(wagen.xy, .7) + vec3(vor, 0.) * 2.15;
  vec3 d = nase - p;
  float weit = length(d);
  d /= weit;
  float kegel = smoothstep(.86, .985, dot(-d, normalize(vec3(vor, -.07))));
  if (kegel > 0. && weit < 34.) {
    float nl = max(dot(n, d), 0.) + .08;
    c += (farbe + glanz(n, d, rauh)) * nl * vec3(1., .88, .66) * 26. * kegel / (1. + weit * weit * .09)
      * smoothstep(34., 12., weit) * schatten(frei, nase);
  }
  vec3 heck = raum(wagen.xy, .7) - vec3(vor, 0.) * 2.4;
  float h = length(heck - p);
  c += farbe * vec3(1., .06, .03) * 1.6 * max(dot(n, normalize(heck - p)), 0.) / (1. + h * h * 1.2) * (1. - selbst);
  return c;
}

vec3 ton(vec3 c){
  c *= 2.6;
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}
`;

export const VOLL = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// The scene: each pixel of the view is looked up in the scene's layers (colour and roughness, surface direction
// and height, what shines by itself and how open it lies to the sky) and lit.
// With a fourth layer the scene comes from pictures rendered ahead, which keep roughness, height and openness
// together in it; without, they ride in the alpha of the three drawn live.
export const BILD = (getrennt: boolean) => `#version 300 es
precision highp float;
in vec2 uv; out vec4 aus;
uniform sampler2D g0, g1, g2, g3;
uniform vec4 feld, sicht;
${RAUM}${LICHT}
vec3 strahlt(vec2 q){ vec3 e = texture(g2, q).rgb; return e / max(1. - e, .04); }
void main(){
  vec2 s = sicht.xy + vec2(uv.x, 1. - uv.y) * sicht.zw, q = (s - feld.xy) / feld.zw;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) { aus = vec4(.012, .016, .022, 1.); return; }
  vec4 a = texture(g0, q), b = texture(g1, q), e = texture(g2, q);
  ${getrennt ? "vec3 m = texture(g3, q).rgb; a.a = m.r; b.a = m.g; e.a = m.b;" : ""}
  float z = b.a * HMAX;
  vec3 ort = raum(vec2(s.x, s.y + z * STEIG), z), n = normalize(b.rgb * 2. - 1.);
  vec3 c = licht(ort, n, pow(a.rgb, vec3(2.2)), a.a, e.a) + strahlt(q);
  // Wet ground mirrors what shines above it: lit windows and lamps run down the screen as streaks.
  float nass = (1. - smoothstep(.06, .3, a.a)) * smoothstep(.85, .97, n.z);
  if (nass > .01)
    for (int i = 1; i <= 8; i++)
      c += strahlt(q - vec2(0., float(i) * 3.2 / feld.w)) * nass * .06 * (1. - float(i) / 9.);
  aus = vec4(ton(c), 1.);
}`;

// The car: the game's model, lit by the same lights. Its colours say what a face is made of.
export const WAGEN_VS = `#version 300 es
in vec3 ort; in vec3 norm; in vec3 farbe;
uniform vec4 wagen, sicht;
out vec3 vOrt, vNorm, vFarbe;
${RAUM}
void main(){
  vec2 vor = normalize(vec2(wagen.z, wagen.w / STAUCH));
  mat3 dreh = mat3(vec3(vor, 0.), vec3(vor.y, -vor.x, 0.), vec3(0., 0., 1.));
  vOrt = raum(wagen.xy, 0.) + dreh * (ort / 128.);
  vNorm = dreh * norm;
  vFarbe = farbe;
  vec2 s = boden(vOrt) - vec2(0., vOrt.z * STEIG);
  vec2 k = (s - sicht.xy) / sicht.zw;
  gl_Position = vec4(k.x * 2. - 1., 1. - k.y * 2., -dot(vOrt - raum(wagen.xy, 0.), BLICK) / 12., 1.);
}`;

export const WAGEN_FS = `#version 300 es
precision highp float;
in vec3 vOrt, vNorm, vFarbe; out vec4 aus;
${RAUM}${LICHT}
void main(){
  vec3 f = vFarbe;
  float hell = max(f.r, max(f.g, f.b));
  bool scheibe = f.r > .47 && f.b > f.r + .06 && f.g > f.r + .06;
  float rauh = scheibe ? .08 : hell < .31 ? .7 : .3;
  vec3 farbe = scheibe ? vec3(.012, .016, .02) : pow(f, vec3(2.2));
  vec3 n = normalize(vNorm);
  vec3 c = licht(vOrt, n, farbe, rauh, .8 + .2 * n.z);
  // A little of the cold sky on what faces up.
  c += vec3(.02, .05, .08) * (scheibe ? 1.6 : .35) * max(n.z, 0.);
  aus = vec4(ton(c), 1.);
}`;
