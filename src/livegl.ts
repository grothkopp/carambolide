// WebGL 2 helpers of the live-lit studies.
export type GL = WebGL2RenderingContext;
export type Ziel = { fbo: WebGLFramebuffer; tex: WebGLTexture[]; w: number; h: number };

export function programm(gl: GL, vs: string, fs: string, eingaben: string[]) {
  const p = gl.createProgram();
  for (const [art, quelle] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(art)!;
    gl.shaderSource(s, quelle);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    gl.attachShader(p, s);
  }
  for (const [i, name] of eingaben.entries()) gl.bindAttribLocation(p, i, name);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
  return p;
}

// A texture that repeats nothing and is read smoothly; from a picture, or empty at a size.
export function textur(gl: GL, quelle: TexImageSource | [number, number]) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  if (Array.isArray(quelle))
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, quelle[0], quelle[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
  return tex;
}

// A framebuffer with `zahl` colour layers and a depth buffer.
export function ziel(gl: GL, w: number, h: number, zahl: number): Ziel {
  const fbo = gl.createFramebuffer(),
    tex = Array.from({ length: zahl }, () => textur(gl, [w, h])),
    tiefe = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  for (const [i, t] of tex.entries())
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
  gl.bindRenderbuffer(gl.RENDERBUFFER, tiefe);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, tiefe);
  gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, w, h };
}

// Sets a float, vec2 or vec4 uniform by name.
export function setze(gl: GL, p: WebGLProgram, name: string, v: number[]) {
  const ort = gl.getUniformLocation(p, name);
  if (v.length === 1) gl.uniform1f(ort, v[0]);
  else if (v.length === 2) gl.uniform2f(ort, v[0], v[1]);
  else gl.uniform4f(ort, v[0], v[1], v[2], v[3]);
}

export function bilder(gl: GL, p: WebGLProgram, tex: Record<string, WebGLTexture>) {
  for (const [i, [name, t]] of Object.entries(tex).entries()) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(gl.getUniformLocation(p, name), i);
  }
}
