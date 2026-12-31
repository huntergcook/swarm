// The crowd. Everything too small for the page to think about one by one lives here, on the graphics card.
// Each insect has a place, a heading, a speed and a stride of its own, kept in a texture. Every frame it looks
// at where it ought to be, turns that way as fast as its legs allow and walks. Nothing is ever put somewhere:
// if a chamber moves, a tunnel closes or a mother wanders off, they notice and walk. If WebGL 2 is missing
// or misbehaves, the field draws a smaller crowd by itself.

const CROWD_W = 512; // insects to a row of the texture
const DUST_COMMON = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2D;
uniform usampler2D uA, uB; uniform uint uSalt;
uvec4 pcg(uvec4 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> 16u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; return v; }
vec4 dice(int id, uint k) { return vec4(pcg(uvec4(uint(id), uSalt, k, 77u)) >> 8u) / 16777216.; }
const float TAU = 6.2831853;
vec2 dir(float a) { return vec2(cos(a), sin(a)); }
float ease(float k) { k = clamp(k, 0., 1.); return k * k * (3. - 2. * k); }
`;
const CROWD_VS = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
// one step of everyone's life
const CROWD_FS = DUST_COMMON + `
uniform sampler2D uMums;      // where the mothers are that you can tell apart
uniform int uCount, uLive, uKeep, uM, uSides, uRow, uRaidRoom, uBirth;
uniform float uDt, uT, uSize, uPack, uN, uNest, uOut, uCarry, uQuick;
uniform vec2 uHome, uRing;    // the egg, and which part of a pit this kind keeps to
uniform vec4 uRoom[10];       // its chambers: centre, radius, and the shape of the wall
uniform vec4 uWay[10];        // the tunnel from each to the mother's chamber: the bend, and the far end
uniform vec4 uWayK[10];       // radius at the far end, how much has been dug, length, width
uniform vec2 uMum[10];        // first mother in the list, and how many
uniform vec4 uSide[8], uSideK[8]; // side galleries: end and bend; which chamber, how much is dug, size of the pocket
uniform vec4 uTrail[3], uTrailK[3]; // ways out to where the food is: from, to; how much is there, and which chamber's it is
uniform vec4 uRaid, uHand, uForm, uLand; uniform vec3 uDent;
layout(location=0) out uvec4 oA; layout(location=1) out uvec4 oB;

float wall(float a, float seed) { return 1. + .07 * sin(3. * a + seed) + .05 * sin(5. * a - seed * 2.); }
// along a tunnel and back, keeping to one side of it; f runs 0 to 1 out and 1 to 2 home
vec2 on(vec2 A, vec2 Q, vec2 B, float ra, float rb, float len, float wide, vec4 s, float f) {
  float q = f < 1. ? f : 2. - f, g = 1. - q; vec2 d = 2. * g * (Q - A) + 2. * q * (B - Q); d = vec2(-d.y, d.x) / max(length(d), 1e-3);
  float a = ease(1. - q * len / max(ra * .9, 1.)), b = ease(1. - g * len / max(rb * .9, 1.));
  return g * g * A + 2. * g * q * Q + q * q * B + d * ((f < 1. ? 1. : -1.) * wide * .2 + (s.y - .5) * wide * .32) + a * dir(s.x * TAU) * sqrt(s.y) * ra * .62 + b * dir(s.z * TAU) * sqrt(s.x) * rb * .62;
}
void main() {
  int id = int(gl_FragCoord.y) * ${CROWD_W} + int(gl_FragCoord.x); if (id >= uCount) { oA = oB = uvec4(0u); return; }
  vec4 s = dice(id, 1u), z = dice(id, 2u); int L = 1; for (int i = 0; i < 3; i++) if (L * 2 <= uM) L *= 2; int M = uM < 2 ? 1 : 2 * L, h = id % M; if (h >= uM) { h -= L; M = L; } else if (uM > 1 && h >= uM - L && h < L) M = L;
  vec4 room = uRoom[h], way = uWay[h], wk = uWayK[h]; bool army = uLand.z > 0., fresh = id >= uLive; vec4 a = vec4(0.), b = vec4(0.); ivec2 at = ivec2(gl_FragCoord.xy); if (!fresh) { a = uintBitsToFloat(texelFetch(uA, at, 0)); b = uintBitsToFloat(texelFetch(uB, at, 0)); }
  vec2 p = a.xy; float ang = a.z, v = a.w, f = b.x, step_ = b.y, grow = b.z, mode = floor(b.w * .5 + .01), load = 0.; // mode: 0 at home, 1 newly hatched and on the way there, 2 hunting
  float quick = .65 + .7 * fract(s.z * 3.7), pace = (13. + uSize * 1.3) * quick * uQuick, hurry = 1.; if (fresh) { f = z.x * 2.; mode = 0.; }

  // at home: a spot of its own, and little walks round it with a rest after each
  float R = room.z, tau = 2.5 + 6. * z.y, epoch = floor(uT / tau + z.z * 7.); vec4 w = dice(id, uint(epoch) * 2u + 11u); vec2 T;
  if (uPack > .5) { float n = max(1., uN / float(M)), k = float(id / M), e = min(1., sqrt((k + .5) / n)), g = k * 2.399963 + room.w; T = dir(g) * R * .97 * e * wall(g, room.w) + dir(w.y * TAU) * sqrt(w.x) * min(R * .8 / sqrt(n), uSize * 1.2); }
  else { float r = R * sqrt(mix(uRing.x * uRing.x, uRing.y * uRing.y, s.x)), g = s.y * TAU; T = dir(g) * r + dir(w.y * TAU) * sqrt(w.x) * min(R * .34, 9. + uSize * 2.2); float l = length(T), g2 = atan(T.y, T.x); T *= clamp(l, R * uRing.x, R * uRing.y * .97) / max(l, 1e-3) * wall(g2, room.w); }
  T += room.xy; vec2 face = vec2(0.); vec2 A = room.xy, Q = way.xy, B = way.zw; float ra = R, rb = wk.x, len = wk.z, wide = wk.w; bool walks = false;

  if (fresh && uBirth > 0) { mode = army ? 0. : 1.; f = 1.; p = army || uBirth > 1 ? uHome + dir(z.x * TAU) * uNest * .3 : on(A, Q, B, ra, rb, len, wide, s, 1.); ang = z.y * TAU; }
  if (mode == 1.) { walks = wk.y > .3; if (!walks || f >= 1.97 || f < .9) { mode = 0.; walks = false; f = 0.; } }
  else if (army && s.w >= .14 && s.w < .66) { // soldiers walk the border
    float g = f * 3.14159265, k = atan(sin(g - uDent.x), cos(g - uDent.x)) / .42, E = 1. + .05 * sin(g * 5. + uT * .2) + .03 * sin(g * 9. - uT * .13) - uDent.y * exp(-k * k); T = uLand.z > 1.5 ? uHome + vec2(cos(g) * uLand.x * 1.12, uLand.w - z.x * (5. + uSize * 1.4)) : uHome + dir(g) * uLand.xy * E + (z.xw - .5) * (5. + uSize * 1.5); if (distance(p, T) < 9. + uSize * 1.2) f = mod(f + (s.z < .84 ? 1. : -1.) * pace * 1.05 * uDt / max(uLand.x, 20.) / 3.14159265, 2.); hurry = 1.25;
  } else if (s.w < .07) { // hunters, if the prey is nearest their chamber
    if (uRaidRoom == h && uRaid.w > .12) { if (mode != 2.) { mode = 2.; f = 0.; } A = room.xy; B = uRaid.xy; Q = (A + B) * .5; rb = uRaid.z; len = distance(A, B); wide = 7.; walks = f < .97; hurry = 1.5; if (!walks) { T = uRaid.xy + uRaid.z * (.45 + .75 * sqrt(s.x)) * dir(s.y * TAU + (w.x - .5) * 1.6); face = uRaid.xy; } } else mode = 0.;
  } else if (!army && s.w < .14) { for (int j = 0; j < 3; j++) if (int(uTrailK[j].y) == h && uTrailK[j].x > .45) { A = uTrail[j].xy; B = uTrail[j].zw; Q = (A + B) * .5; rb = 12.; len = distance(A, B); wide = 9.; walks = true; load = f >= 1. ? 1. : 0.; hurry = 1.4; break; } }
  else if (!army && s.w < .35) { walks = wk.y > .4; load = uCarry > .5 && f < 1. && z.w < .6 ? 1. : 0.; hurry = 1.3; } // up and down the tunnel to the mother
  else if (!army && s.w < .5 && uMum[h].y > 0.) { // in attendance: a ring round her, wherever she is
    vec4 mum = texelFetch(uMums, ivec2(int(uMum[h].x + min(floor(z.x * uMum[h].y), uMum[h].y - 1.)), uRow), 0); T = mum.xy + dir(s.y * TAU + (w.x - .5) * 1.1) * (mum.z * .5 + uSize * (.55 + 1.1 * s.x) + 1.5); face = mum.xy; hurry = 1.6;
  } else if (!army && s.w < .58 && uSides > 0) for (int i = 0; i < 8; i++) { if (i >= uSides) break; int j = (int(z.x * float(uSides)) + i) % uSides; if (int(uSideK[j].x) == h && uSideK[j].y > .95) { A = room.xy; B = uSide[j].xy; Q = uSide[j].zw; rb = uSideK[j].z; len = distance(A, Q) + distance(Q, B); wide = 5.; walks = true; break; } }

  if (uForm.y > 0. && uForm.y * 1.9 - s.w * .9 > .5) { // now and then everyone joins in
    float u = fract(s.x * 3.17 + s.z), k = s.y, g = u * TAU + uT * .06, r = uForm.z; vec2 o;
    if (uForm.x < .5) o = dir(g) * r * (.86 + .14 * k); else if (uForm.x < 1.5) { float q = u * 15.7; o = dir(q + uT * .12) * r * (.12 + .88 * u) + (k - .5) * r * .1; } else if (uForm.x < 2.5) o = k < .45 ? vec2(cos(g), sin(g) * .5) * r * (.94 + .06 * s.w) : dir(g) * r * .3 * sqrt(s.w); else if (uForm.x < 3.5) o = vec2((u * 2. - 1.) * r * 1.1, sin(u * 12.6 + uT * .3) * r * .28 + (floor(k * 3.) - 1.) * r * .42); else o = dir(g) * r * (1. - .5 * abs(cos(g * 2.5))) * (.8 + .2 * k);
    T = uHome + o; walks = false; load = 0.; hurry = 2.6; face = vec2(0.);
  }
  if (uHand.w > 0. && uHand.w * 1.8 - z.y * .8 > .5) { T = uHand.xy + uHand.z * sqrt(s.x) * dir(s.y * TAU + (w.x - .5) * 1.4); walks = false; load = 0.; hurry = 3.; face = vec2(0.); }
  bool leaving = id >= uKeep; if (leaving && uOut > 8.) grow -= uDt * 1.7; else if (leaving) { T = uHome + dir(s.y * TAU) * uNest * .3; walks = false; load = 0.; hurry = 2.4; face = vec2(0.); if (distance(p, uHome) < uNest * .75 || uOut > 6.) grow -= uDt * 1.6; }
  if (walks) { len = max(len, 8.); T = on(A, Q, B, ra, rb, len, wide, s, f); if (distance(p, T) < 7. + uSize * 1.1) { f += pace * hurry * 1.1 * uDt / len; if (mode == 2.) f = min(f, 1.); else if (f >= 2.) f = mode == 1. ? 2. : f - 2.; } }

  if (fresh && uBirth == 0) { p = T; ang = z.y * TAU; grow = 1.; } if (!leaving) grow = min(1., grow + uDt * 1.7);
  vec2 d = T - p; float far = length(d), rest = .8 + uSize * .12, top = min(pace * hurry * (1. + clamp((far - 30.) / 70., 0., 1.2)), (62. + uSize * 1.5) * (.8 + .4 * s.x) * (uHand.w > 0. || uQuick > 1.71 ? 1.7 : 1.)), go = far < rest ? 0. : top * min(1., far / (5. + uSize * .5)), to = atan(d.y, d.x), still = 0.;
  if (far < rest && face != vec2(0.)) { vec2 q = face - p; to = atan(q.y, q.x); still = 1.; }
  float q = atan(sin(to - ang), cos(to - ang)); if (go > 0. || still > 0.) ang += clamp(q, -1., 1.) * min(1., uDt * (5. + 26. / (uSize + 4.))); go *= max(.12, cos(q)); v += (go - v) * min(1., uDt * 7.); p += dir(ang) * v * uDt; step_ = mod(step_ + v * uDt / (uSize * .13 + .35), 4.);
  oA = floatBitsToUint(vec4(p, mod(ang, TAU), v)); oB = floatBitsToUint(vec4(f, step_, max(grow, 0.), mode * 2. + load));
}`;
// and a picture of each, where it stands
const DUST_VS = DUST_COMMON + `
uniform vec4 uRipple;     // a flash that runs through the crowd: radius, width, whiteness
uniform vec3 uCam;        // the point in the middle of the screen, and the zoom
uniform vec2 uView, uHome, uGuard; uniform float uDpr, uSize, uBox, uFade, uMark;
out vec3 vH; out float vWhite, vLoad, vTone, vMark;
void main() {
  ivec2 at = ivec2(gl_VertexID % ${CROWD_W}, gl_VertexID / ${CROWD_W}); vec4 a = uintBitsToFloat(texelFetch(uA, at, 0)), b = uintBitsToFloat(texelFetch(uB, at, 0)), s = dice(gl_VertexID, 1u); float scale = uFade * min(1., b.z), far = distance(a.xy, uHome);
  vH = vec3(cos(a.z), sin(a.z), floor(mod(b.y * 2., 8.))); vWhite = exp(-pow((far - uRipple.x) / uRipple.y, 2.)) * uRipple.z; vTone = fract(s.z * 19.7 + s.x * 5.1); vLoad = mod(b.w, 2.) > .5 ? 1. : 0.;
  vMark = fract(s.z * 31.3 + s.y * 7.7) < uMark ? 1. : 0.; // insects too small to show the marks of their strain still catch the light
  vec2 q = ((a.xy - uCam.xy) * uCam.z) / uView * 2.; gl_Position = vec4(q.x * uGuard.x, -q.y * uGuard.y, 0., 1.); gl_PointSize = scale < .02 ? 0. : max(1., uBox * uSize * uCam.z * scale * uDpr);
}`;
const DUST_HEAD = `#version 300 es
precision mediump float;
in vec3 vH; in float vWhite, vLoad, vTone, vMark; out vec4 o;
uniform sampler2D uTex; uniform float uPx, uGain, uHalo; uniform vec3 uGround;
vec2 turned() { vec2 d = gl_PointCoord - .5; return vec2(d.x * vH.x + d.y * vH.y, d.y * vH.x - d.x * vH.y); }
const vec3 INK = vec3(.090, .075, .102);
`;
// a real silhouette, for bugs big enough to have legs
const DUST_SPRITE = DUST_HEAD + `void main() {
  vec2 q = turned(); if (max(abs(q.x), abs(q.y)) > .49) discard;
  vec2 at = vec2((q.x + .5 + vH.z) * .125, q.y + .5); vec4 t = min(texture(uTex, at) * uGain, 1.); t.rgb = min(t.rgb, t.a);
  o = vec4(mix(t.rgb, vec3(t.a), clamp(vWhite, 0., 1.)), t.a);
  float halo = clamp(texture(uTex, at, 2.6).a * uHalo, 0., 1.) * (1. - o.a); o += vec4(uGround * halo, halo);
  float load = vLoad * clamp((.09 - length(q - vec2(.36, 0.))) * uPx, 0., 1.); o = mix(o, vec4(1.), load);
}`;
// a stroke with a waist, for the rest
const DUST_SPECK = DUST_HEAD + `void main() {
  vec2 q = turned() * uPx; float s = uPx * .5, half_ = s * .56, waist = s * (.30 - .10 * cos(q.x / half_ * 3.1));
  float d = length(vec2(max(abs(q.x) - half_, 0.), q.y)) - max(waist, .55); float a = clamp(.5 - d, 0., 1.);
  // no two are quite the same black, so a heap of them still looks like a heap of bugs
  vec3 c = mix(mix(INK, uGround, .42 * vTone * vTone * clamp(1.6 - uPx * .08, 0., 1.)), vec3(1.), clamp(vWhite + vLoad * step(half_ * .35, q.x) + vMark * step(q.x, -half_ * .3), 0., 1.)); o = vec4(c * a, a);
  float rim = clamp(1.5 - d, 0., 1.) * uHalo * (1. - a); o += vec4(uGround * rim, rim); if (o.a < .02) discard;
}`;


class Dust {
  constructor(canvas) {
    this.cv = canvas; this.ok = false; this.drawn = 0; this.kinds = new Map(); this.herds = new Map(); this.key = 'swarm-to-scale:gpu';
    // if the last visit died while the shaders were being built, leave the card alone for a day
    let note = 0; try { note = +localStorage.getItem(this.key) || 0; } catch (e) { } if (Date.now() - note < 864e5) return;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; this.programs = null; this.kinds.clear(); this.herds.clear(); this.mums = null; }); canvas.addEventListener('webglcontextrestored', () => this.build());
    addEventListener('pagehide', () => this.note(0)); this.build();
  }
  note(v) { try { v ? localStorage.setItem(this.key, String(v)) : localStorage.removeItem(this.key); } catch (e) { } }

  build() {
    const gl = this.gl; this.par = gl.getExtension('KHR_parallel_shader_compile'); this.note(Date.now()); this.max = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    this.programs = [[DUST_VS, DUST_SPRITE], [DUST_VS, DUST_SPECK], [CROWD_VS, CROWD_FS]].map(([vs, fs]) => { const P = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); } gl.linkProgram(P); return { P, u: null }; });
  }
  // the shaders are built in the background; until then the field manages without
  ready() {
    if (this.ok) return true; const gl = this.gl; if (!gl || !this.programs || gl.isContextLost()) return false;
    if (this.par ? this.programs.some(p => !gl.getProgramParameter(p.P, this.par.COMPLETION_STATUS_KHR)) : !this.waited) { this.waited = true; return false; }
    for (const p of this.programs) {
      if (!gl.getProgramParameter(p.P, gl.LINK_STATUS)) { console.warn('[Swarm to Scale]', gl.getAttachedShaders(p.P).map(s => gl.getShaderInfoLog(s)).join(' ').slice(0, 500), gl.getProgramInfoLog(p.P)); this.programs = null; this.note(0); return false; }
      p.u = {}; for (let i = 0, n = gl.getProgramParameter(p.P, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p.P, i).name; p.u[name.replace('[0]', '')] = gl.getUniformLocation(p.P, name); } gl.useProgram(p.P); for (const [n, unit] of [['uTex', 0], ['uA', 1], ['uB', 2], ['uMums', 3]]) if (p.u[n]) gl.uniform1i(p.u[n], unit);
    }
    this.note(0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.mums = this.texture(gl.RGBA32F, MUMS, 4); this.mumList = new Float32Array(MUMS * 16);
    const h = this.herd('?', 1); gl.bindFramebuffer(gl.FRAMEBUFFER, h.side[0].fb); const fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.drop('?'); if (!fine) { this.programs = null; return false; }
    return (this.ok = true);
  }
  texture(format, w, h) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }

  // ---- a herd is one kind of creature: two copies of everybody, one to read from and one to write to
  page(rows) { const gl = this.gl, a = this.texture(gl.RGBA32UI, CROWD_W, rows), b = this.texture(gl.RGBA32UI, CROWD_W, rows), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { a, b, fb, rows }; }
  free(s) { const { gl } = this; gl.deleteTexture(s.a); gl.deleteTexture(s.b); gl.deleteFramebuffer(s.fb); }
  drop(name) { const h = this.herds.get(name); if (h) { h.side.forEach(s => this.free(s)); this.herds.delete(name); } }
  herd(name, n) { let h = this.herds.get(name); if (!h) { const rows = Math.max(2, 2 ** Math.ceil(Math.log2(Math.max(1, n) / CROWD_W * 1.2 + 1))); let q = 7; for (const ch of name) q = (q * 31 + ch.charCodeAt(0)) >>> 0; this.herds.set(name, h = { side: [this.page(rows), this.page(rows)], now: 0, live: 0, out: 0, salt: q, waiting: [] }); } return h; }
  empty() { if (this.gl) for (const n of [...this.herds.keys()]) this.drop(n); }
  // someone the page has been looking after joins the crowd where they stand
  adopt(name, b) { if (!this.ok) return false; const h = this.herds.get(name); if (!h || h.waiting.length > 60) return false; h.waiting.push(b); return true; }

  // everybody takes a step. f.crowdOf(g) says where a kind lives; f.mothers() where the big ones are.
  step(f, groups, dt) {
    if (!this.ok) return; const gl = this.gl, p = this.programs[2], u = p.u; gl.disable(gl.BLEND); gl.useProgram(p.P); const hand = f.gather, hunt = f.hunt;
    const rowOf = f.mothers(this.mumList); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.mums); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MUMS, 4, gl.RGBA, gl.FLOAT, this.mumList);
    gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uT, f.t % 40000); gl.uniform1f(u.uNest, f.nest); gl.uniform2f(u.uHome, f.hx, f.hy); gl.uniform4f(u.uRaid, hunt.x, hunt.y, hunt.r, hunt.k); gl.uniform4f(u.uHand, hand.x, hand.y, hand.r, hand.k); gl.uniform3f(u.uDent, f.extra.rival ? f.extra.rival.side : 0, f.side ? 0 : f.dent(), 0); gl.uniform4f(u.uForm, f.form ? f.form.shape : 0, f.form ? f.form.k : 0, Math.min(f.landX, f.landY) * 0.82, 0);
    // in a very big crowd the smallest kinds take two steps at once, every other frame
    this.beat = (this.beat || 0) + 1; const busy = this.drawn > 40000; let turn = 0; const seen = new Set(); for (const g of groups) {
      if (g.odd) continue; const n = Math.floor(g.dust); let h = this.herds.get(g.name); if (n < 1 && !h) continue; const c = f.crowdOf(g, rowOf), found = !h; if (!c && !h) continue; h = h || this.herd(g.name, n); if (c) h.c = c; if (!h.c) continue; seen.add(g.name); const w = h.c;
      // too small a page for them all: carry everyone over to a bigger one with this very step
      let count = Math.max(n, h.live); const to = 1 - h.now, need = Math.ceil((count + h.waiting.length) / CROWD_W); if (need > h.side[to].rows) { this.free(h.side[to]); h.side[to] = this.page(Math.max(need, h.side[to].rows * 2)); }
      if (h.waiting.length && n >= h.live) { const s = h.side[h.now], F = new Float32Array(4), U = new Uint32Array(F.buffer), put = (t, x, y, ...v) => { F.set(v); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, U); }; for (const b of h.waiting) { const i = h.live; if (Math.floor(i / CROWD_W) >= s.rows) break; put(s.a, i % CROWD_W, Math.floor(i / CROWD_W), b.x, b.y, ((b.a % TAU) + TAU) % TAU, Math.hypot(b.vx, b.vy)); put(s.b, i % CROWD_W, Math.floor(i / CROWD_W), 0, 0, Math.min(1, b.s), 0); h.live++; } g.dust = Math.max(g.dust, h.live); count = Math.max(count, h.live); } h.waiting.length = 0;
      const keep = Math.max(0, Math.min(count, Math.max(n, 0))); if (keep < count) { h.out = n < h.keep ? Math.min(h.out, 0.02) : h.out + dt; h.keep = n; if (h.out > (g.leave ? 7.2 : 0.7)) { count = h.live = keep; h.out = 0; h.keep = undefined; } } else { h.out = 0; h.keep = undefined; }
      h.owed = (h.owed || 0) + dt; if (busy && g.size < 6 && count === h.live && (this.beat + turn++) & 1 && h.owed < 0.09) { seen.add(g.name); continue; } gl.uniform1f(u.uDt, h.owed); h.owed = 0;
      if (!count) { if (!g.dustTo) { this.drop(g.name); seen.delete(g.name); } continue; } const rows = Math.ceil(count / CROWD_W), from = h.side[h.now], into = h.side[to];
      gl.uniform1ui(u.uSalt, h.salt); gl.uniform1i(u.uCount, count); gl.uniform1i(u.uLive, h.live); gl.uniform1i(u.uKeep, keep); gl.uniform1f(u.uOut, g.leave ? h.out : 9); gl.uniform1i(u.uBirth, found && !g.born ? 0 : g.hatch > 0 && g.army ? 2 : 1); gl.uniform1f(u.uN, count); gl.uniform1f(u.uSize, Math.max(f.speck, g.size)); gl.uniform1f(u.uPack, g.army || w.shared ? 0 : g.size > 5 ? 1 : 0); gl.uniform1f(u.uCarry, w.carry); gl.uniform1f(u.uQuick, f.quick(g)); gl.uniform4f(u.uLand, f.landX, f.landY, g.army ? f.side ? 2 : 1 : 0, f.side ? f.surface() : 0);
      gl.uniform1i(u.uM, w.m); gl.uniform2f(u.uRing, w.r0, w.r1); gl.uniform4fv(u.uRoom, w.room); gl.uniform4fv(u.uWay, w.way); gl.uniform4fv(u.uWayK, w.wayK); gl.uniform2fv(u.uMum, w.mum); gl.uniform1i(u.uRow, w.row); gl.uniform1i(u.uSides, w.sides); gl.uniform4fv(u.uSide, w.side); gl.uniform4fv(u.uSideK, w.sideK); gl.uniform4fv(u.uTrail, w.trail); gl.uniform4fv(u.uTrailK, w.trailK); gl.uniform1i(u.uRaidRoom, w.raid);
      this.bind(from); gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb); gl.viewport(0, 0, CROWD_W, rows); gl.drawArrays(gl.TRIANGLES, 0, 3); h.now = to; h.live = count; h.count = count; g.born = true;
      // once, make sure the card really did it: if not, the page looks after the swarm by itself
      if (!this.proven && (h.steps = (h.steps || 0) + 1) > 9) { this.proven = true; const U = new Uint32Array(4), F = new Float32Array(U.buffer); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, U); if (!(F[2] > 0 && F[2] <= 1)) { console.warn('[Swarm to Scale] the graphics card cannot move the crowd'); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.empty(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.ok = false; this.programs = null; return; } }
    }
    for (const name of [...this.herds.keys()]) if (!seen.has(name)) this.drop(name); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND);
  }
  bind(s) { const { gl } = this; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.a); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.b); }

  // eight steps of a walk, in one picture. A finer one is made when you look closely.
  kind(name, fine) {
    const key = fine ? name + '+' : name; let k = this.kinds.get(key); if (k) return k; if (this.made >= 2) return null; this.made++; if (this.kinds.size > 90) { for (const q of this.kinds.values()) this.gl.deleteTexture(q.tex); this.kinds.clear(); }
    const gl = this.gl, px = fine ? 384 : 96, c = document.createElement('canvas'); c.width = px * 8; c.height = px; const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { x.save(); x.beginPath(); x.rect(px * i, 0, px, px); x.clip(); x.setTransform(px / 1.7, 0, 0, px / 1.7, px * (i + 0.5), px / 2); drawBug(x, name, i / 8 * TAU, INK, PALE, fine ? 110 : 24); x.restore(); }
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    k = { tex }; this.kinds.set(key, k); return k;
  }

  draw(f, groups) {
    const gl = this.gl, W = f.cv.width, H = f.cv.height, z = f.cam.z; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.made = 0;
    // points vanish when their middle leaves the view, so the view is made a little larger than the canvas
    const guard = Math.min(520, Math.floor(this.max / 2)); gl.viewport(-guard, -guard, W + guard * 2, H + guard * 2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.drawn = 0;
    const list = groups.filter(g => this.herds.get(g.name)?.count).sort((a, b) => a.size - b.size), wave = f.wave; let last = null;
    for (const g of list) {
      const h = this.herds.get(g.name), size = f.seen(g), fade = 1 - clamp((size - 210) / 90, 0, 1); if (fade <= 0) continue;
      const k = size >= 7 ? this.kind(g.skin, size * f.dpr > 72) || this.kind(g.skin) || this.kinds.get(g.skin) || this.kinds.get(g.name) : null, p = this.programs[k ? 0 : 1], u = p.u, box = k ? 1.7 : 1.5;
      if (last !== p) { last = p; gl.useProgram(p.P); gl.uniform2f(u.uView, f.w, f.h); gl.uniform2f(u.uHome, f.hx, f.hy); gl.uniform3f(u.uCam, f.cam.x, f.cam.y, z); gl.uniform2f(u.uGuard, W / (W + guard * 2), H / (H + guard * 2)); gl.uniform1f(u.uDpr, f.dpr); gl.uniform4f(u.uRipple, wave ? wave.r : -999, wave ? wave.w : 1, wave ? wave.white : 0, 0); gl.uniform3fv(u.uGround, f.floorRGB()); }
      gl.uniform1ui(u.uSalt, h.salt); gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uSize, size / z); gl.uniform1f(u.uBox, box); gl.uniform1f(u.uPx, box * size * f.dpr); gl.uniform1f(u.uGain, 1 + clamp((20 - size * f.dpr) / 24, 0, 0.5)); gl.uniform1f(u.uHalo, k ? 2.6 * clamp((size - 6) / 5, 0, 1) : 0.6 * clamp((box * size * f.dpr - 3.5) / 5, 0, 1)); gl.uniform1f(u.uMark, /~lantern/.test(g.skin) ? 0.3 : /~(?!guard|lv)/.test(g.skin) ? 0.08 : 0);
      this.bind(h.side[h.now]); if (k) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.tex); } gl.drawArrays(gl.POINTS, 0, h.count); this.drawn += h.count;
    }
  }
}
const MUMS = 192;
