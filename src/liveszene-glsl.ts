import { RAUM } from "./livelicht-glsl";

// Shaders of the fully live study (`liveszene.ts`): the city's geometry drawn into the scene's layers each frame,
// with its materials worked out in the shader, and once from straight above as the height map for shadows.
export const SZENE_VS = `#version 300 es
in vec3 ort; in vec3 norm; in float stoff;
uniform vec4 feld;
uniform float grundriss;
out vec3 vOrt, vNorm; flat out int vStoff;
${RAUM}
void main(){
  vOrt = ort; vNorm = norm; vStoff = int(stoff + .5);
  vec2 s = boden(ort) - vec2(0., ort.z * STEIG * (1. - grundriss));
  vec2 k = (s - feld.xy) / feld.zw * 2. - 1.;
  float tief = mix(-(ort.y * BLICK.y + ort.z * BLICK.z) / 400., -ort.z / HMAX, grundriss);
  gl_Position = vec4(k, tief, 1.);
}`;

// From above only the height counts.
export const GRUNDRISS_FS = `#version 300 es
precision highp float;
in vec3 vOrt, vNorm; flat in int vStoff; out vec4 aus;
void main(){ aus = vec4(vOrt.z / 24., 0., 0., 1.); }`;

const RAUSCHEN = `
// A hash without sin(): large arguments lose their digits on phone GPUs and leave blocks.
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ return .5 * n2(p) + .25 * n2(p * 2.03 + 7.) + .125 * n2(p * 4.1 + 19.) + .0625 * n2(p * 8.3 + 3.) + .0625 * n2(p * 16.7); }
// Fine grain at f per metre, fading to its mean where a pixel is too large to show it: no shimmer zoomed out.
float grain(vec2 p, float f){ return mix(.5, n2(p * f), clamp(1.5 - max(fwidth(p.x), fwidth(p.y)) * f * 4., 0., 1.)); }
`;

// Colour and roughness per material, in the order of STOFFE in liveszene.ts; w says how much it shines by itself.
const STOFFE = `
const vec4 FARBE[17] = vec4[17](
  vec4(.05, .047, .045, .0), vec4(.13, .12, .108, 0.), vec4(.22, .21, .2, 0.), vec4(.5, .05, .03, 0.),
  vec4(.62, .6, .56, 0.), vec4(.36, .37, .39, 0.), vec4(.03, .03, .035, 0.), vec4(.75, .42, .03, 0.),
  vec4(.16, .09, .045, 0.), vec4(.17, .06, .04, 0.), vec4(.05, .047, .05, 0.), vec4(.05, .048, .05, 0.),
  vec4(1., .5, .13, 30.), vec4(.55, .36, .04, 0.), vec4(.02, .7, 1., 5.), vec4(1., .45, .1, .9), vec4(1., .45, .05, 1.6));
const float RAUH[17] = float[17](.3, .3, .55, .38, .38, .4, .4, .4, .6, .7, .7, .6, .3, .45, .3, .3, .3);
`;

export const SZENE_FS = `#version 300 es
precision highp float;
in vec3 vOrt, vNorm; flat in int vStoff;
layout(location = 0) out vec4 a0; layout(location = 1) out vec4 a1; layout(location = 2) out vec4 a2;
${RAUSCHEN}${STOFFE}
// Wet ground, as the rendered study's material has it: a fine grain, broad wet patches with puddles in them,
// paving joints, and rain rings in the puddles. Returns its little height and sets colour and roughness.
float grund(vec2 p, bool platten, out vec3 farbe, out float rauh){
  // The colour's grain sits at 9 per metre, as in the rendered study's material: at 2.2 it stood on the ground as
  // coarse blotches (Stefan, 6 December 2026). A broad, faint unevenness lies under it.
  float gross = fbm(p * .16 + 3.), wolke = fbm(p * .9 + 11.);
  float fein = .3 * n2(p * 2.2 + 4.) + .4 * grain(p + 9., 4.5) + .3 * grain(p, 9.), korn = grain(p + 2., 15.);
  float kante = platten ? .56 : .5;
  float nass = smoothstep(kante, kante + .1, gross), feucht = smoothstep(kante - .14, kante + .1, gross);
  // Gentle waves carry the gloss as a streak; the grain only roughens it a little.
  float hoch = fbm(p * 1.3 + 2.) * .05 + fein * .012 + korn * .006;
  farbe = mix(platten ? vec3(.065, .06, .056) : vec3(.022, .021, .022), platten ? vec3(.13, .12, .108) : vec3(.05, .047, .045), clamp(fein * 1.3 - .15, 0., 1.)) * (.88 + .24 * wolke);
  if (platten) {
    vec2 f = abs(fract(p / 2.4) - .5);
    float fuge = smoothstep(.488, .497, max(f.x, f.y));
    farbe *= (1. - .7 * fuge) * (.84 + .22 * h1(floor(p / 2.4)));
    hoch -= fuge * .02;
    nass = max(nass, fuge * feucht * .8);
  }
  farbe = mix(farbe, vec3(.012, .012, .014), feucht * .2);
  rauh = mix((.14 + .2 * fein) * (1. - .35 * feucht), .03, nass);
  vec2 z = floor(p * 1.7), in_ = fract(p * 1.7) - .5;
  float d = length(in_ - (vec2(h1(z), h1(z + 31.)) - .5) * .5);
  return hoch * (1. - nass) + sin(d * 46.) * smoothstep(.36, .05, d) * .004 * nass;
}
void main(){
  vec3 n = normalize(vNorm), farbe = FARBE[vStoff].rgb, strahlt = FARBE[vStoff].rgb * FARBE[vStoff].w;
  float rauh = RAUH[vStoff];
  vec2 p = vec2(vOrt.x, vOrt.y * .78);
  if (vStoff < 2) {
    float e = .03, hier = grund(p, vStoff == 1, farbe, rauh);
    vec3 f; float r;
    n = normalize(vec3(hier - grund(p + vec2(e, 0.), vStoff == 1, f, r), hier - grund(p + vec2(0., e), vStoff == 1, f, r), e * 3.2));
  } else {
    farbe *= .68 + .5 * fbm(vOrt.xy * 1.6 + vOrt.z);
    if (vStoff == 10 && n.y > .5) {
      // A wall towards the viewer: rows of windows, some of them lit.
      vec2 zelle = vec2(vOrt.x / 1.25, vOrt.z / 1.45), in_ = fract(zelle);
      float wahl = h1(floor(zelle) + floor(vOrt.y * 3.));
      if (in_.x > .22 && in_.x < .78 && in_.y > .3 && in_.y < .82 && vOrt.z > .5) {
        farbe = vec3(.012, .016, .02); rauh = .1;
        if (wahl > .55) strahlt = (wahl > .93 ? vec3(.3, .7, 1.) * .2 : vec3(1., .5, .14) * (.13 + .5 * fract(wahl * 7.)));
      }
    }
  }
  a0 = vec4(pow(farbe, vec3(1. / 2.2)), rauh);
  a1 = vec4(n * .5 + .5, vOrt.z / 24.);
  a2 = vec4(strahlt / (1. + strahlt), 1.);
}`;
