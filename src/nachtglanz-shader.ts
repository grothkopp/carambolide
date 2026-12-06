// The shader passes of the night study (`nachtglanz.ts`).
export const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// What glows: the bright, warm part of the frame, at a quarter of its size.
export const HELL = `precision mediump float; varying vec2 uv; uniform sampler2D bild; uniform vec2 px;
void main(){
  vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(mod(float(i), 2.) - .5, floor(float(i) / 2.) - .5) * 2. * px;
    vec3 s = texture2D(bild, uv + o).rgb;
    float l = max(s.r, max(s.g, s.b));
    c += s * smoothstep(.56, .86, l) * (.55 + .9 * max(0., s.r - s.b));
  }
  gl_FragColor = vec4(c * .25, 1.);
}`;

// A blur along one axis; `nach` shifts the taps so the light of a source runs one way only (a reflection).
export const WEICH = `precision mediump float; varying vec2 uv; uniform sampler2D bild; uniform vec2 schritt; uniform float nach;
void main(){
  vec3 c = vec3(0.); float summe = 0.;
  for (int i = -8; i <= 8; i++) {
    float t = float(i), g = exp(-t * t / 24.);
    float lage = mix(t, t + 8., nach);
    float w = mix(g, exp(-(t + 8.) / 6.), nach);
    c += texture2D(bild, uv + schritt * lage).rgb * w; summe += w;
  }
  gl_FragColor = vec4(c / summe, 1.);
}`;

export const BILD = `precision highp float; varying vec2 uv;
uniform sampler2D bild, schein, spiegel; uniform vec2 groesse, rollen, wagen, blick; uniform float zoom, zeit, ruhig;
uniform vec2 lampen[16]; uniform int zahl;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ return .5 * n(p) + .25 * n(p * 2.1 + 7.) + .125 * n(p * 4.3 + 19.) + .0625 * n(p * 8.7 + 3.); }
// Rain rings: one drop per cell of the world, each on its own clock.
float ringe(vec2 w){
  vec2 zelle = floor(w / 11.), in_ = fract(w / 11.) - .5;
  float r = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 z = zelle + vec2(float(x), float(y));
    vec2 ort = vec2(h(z), h(z + 31.)) - .5 + vec2(float(x), float(y));
    float t = fract(zeit * (.45 + .4 * h(z + 5.)) + h(z + 9.));
    float d = length((in_ - ort) * vec2(1., 1.28));
    r += smoothstep(.035, 0., abs(d - t * .42)) * (1. - t) * (1. - t);
  }
  return r;
}
void main(){
  vec2 pixel = vec2(uv.x, 1. - uv.y) * groesse;
  vec2 welt = pixel / zoom + rollen;
  vec3 farbe = texture2D(bild, uv).rgb;
  float l = dot(farbe, vec3(.299, .587, .114));
  float spitze = max(farbe.r, max(farbe.g, farbe.b));
  // What the game painted is the surface: it keeps a third of its colour, the light gives the rest.
  vec3 grund = mix(vec3(l), farbe, .38) * vec3(1., .97, .93);
  float korn = n(welt * 2.6) * .5 + n(welt * 9.) * .5;
  grund *= .8 + .4 * korn;
  float nass = smoothstep(.47, .62, fbm(welt * .03 + 4.));
  float film = .3 + .7 * nass;
  float rau = mix(.45 + 1.1 * n(welt * 1.7), .8 + .4 * n(welt * .9 + zeit * .6 * (1. - ruhig)), nass);
  vec3 licht = vec3(.27, .34, .45);
  vec3 glanz = vec3(0.);
  vec3 natrium = vec3(1., .58, .2);
  for (int i = 0; i < 16; i++) {
    if (i >= zahl) break;
    vec2 d = (welt - lampen[i]) * vec2(1., 1.28);
    float weit = length(d);
    licht += natrium * 3.4 / (1. + weit * weit / 150.) * smoothstep(104., 22., weit);
    // The lamp's head stands 14 above its foot; its mirror image lies as far below it and runs on down the screen.
    vec2 s = welt - lampen[i] - vec2(0., 13.);
    float lang = s.y < 0. ? 5. : 26.;
    glanz += natrium * exp(-s.x * s.x / 14.) * exp(-s.y * s.y / (lang * lang)) * 1.5;
    glanz += natrium * exp(-s.x * s.x / 260.) * exp(-s.y * s.y / 900.) * .22;
  }
  // The car: two headlights down the road, two tail lights behind.
  vec2 vom = welt - wagen;
  vom.y *= 1.28;
  vec2 voraus = vec2(blick.x, blick.y * 1.28);
  voraus /= max(.001, length(voraus));
  float laengs = dot(vom, voraus), quer = dot(vom, vec2(-voraus.y, voraus.x));
  float kegel = smoothstep(.0, 12., laengs) * smoothstep(.34, .0, abs(quer) / max(1., laengs + 8.)) / (1. + laengs * laengs / 2600.);
  licht += vec3(1., .86, .62) * 2.2 * kegel * smoothstep(120., 40., laengs);
  float heck = exp(-(pow(laengs + 13., 2.) / 40.)) * exp(-quer * quer / 30.);
  licht += vec3(1., .12, .06) * 1.6 * heck;
  glanz += vec3(1., .1, .05) * exp(-pow(laengs + 17., 2.) / 90.) * exp(-quer * quer / 26.) * .5;
  // Paving joints every 26 units, and a glitter of wet grit where a lamp reaches.
  vec2 fuge = abs(fract(welt / 26.) - .5);
  grund *= 1. - .22 * smoothstep(.485, .5, max(fuge.x, fuge.y)) * smoothstep(.1, .3, l);
  vec3 c = grund * licht;
  c += max(licht - .5, 0.) * pow(n(welt * 13.) * n(welt * 5.3 + 9.), 3.) * film * 1.6;
  // What shines by itself stays as painted: windows, lamp heads, neon, the aiming marks.
  c = mix(c, farbe * 1.15, smoothstep(.5, .82, spitze));
  c *= mix(1., .72, nass);
  c += glanz * film * rau;
  c += texture2D(spiegel, uv).rgb * film * rau * 1.1;
  c += texture2D(schein, uv).rgb * 1.2;
  float ring = ringe(welt) * (1. - ruhig);
  c += ring * nass * (vec3(.03, .05, .06) + glanz * 1.2 + grund * licht * .9);
  // A little of the cold sky stands in the puddles away from the lamps.
  c += nass * vec3(.012, .075, .11) * smoothstep(.4, .8, n(welt * .22 + 40.)) * smoothstep(1.1, .3, length(licht));
  c = c / (1. + c * .35);
  vec2 m = uv - .5;
  c *= 1. - .5 * smoothstep(.32, .9, length(m * vec2(1., .9)));
  c += (h(pixel + fract(zeit) * 61.) - .5) * .026 * (1. - ruhig * .5);
  gl_FragColor = vec4(c, 1.);
}`;
