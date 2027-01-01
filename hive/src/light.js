// The light. The swarm starts as flat black paper, and over some months it turns solid: first a shadow, then an edge, then a
// curve, then legs that stand, then a polish. `look` says how far along that is, from 0 to 7, and it only ever creeps.
// There is one light, fixed to the screen, from the upper left; insects turn under it. So nothing is painted on: a worker carves
// the shape of each creature once (carve.js), and the graphics card lights it as it faces now.

const SHAPE_BOX = 1.9, LOOKS = ['Paper', 'Lifted', 'Edged', 'First light', 'Rounded', 'Standing', 'Glossy', 'Polished'];

const LIT_BODY = `
uniform mediump sampler2DArray uS0, uS1; uniform vec3 uGround, uFloor; uniform float uLook, uHalo, uGain; uniform int uTaps;
const vec3 INK = vec3(.090, .075, .102); const float BOX = 1.9, HIGH = .5, RISE = 1.5;
const vec2 SUN = vec2(-.622, -.783); const vec3 LAMP = vec3(-.402, -.506, .763), HALF = vec3(-.214, -.270, .939);
float ramp(float a, float b) { return smoothstep(a, b, uLook); }
// v: where on the insect, in body lengths, as the screen sees it. h: heading (cos, sin), step of the walk, whiteness. px: how long it is on the screen. alpha: how much of it to show
vec4 lit(vec2 v, vec4 h, float px, float alpha) {
  float lift = ramp(0., 1.2), edged = ramp(.9, 2.2), round_ = ramp(1.8, 4.4), stand = ramp(3.6, 5.4), gloss = ramp(4.8, 7.), big = smoothstep(18., 64., px);
  mat2 turn = mat2(h.x, -h.y, h.y, h.x); vec2 uv = turn * v / BOX + .5; float lod = max(0., log2(float(textureSize(uS1, 0).x) / BOX / px)), in_ = step(max(abs(uv.x - .5), abs(uv.y - .5)), .5), round1 = textureLod(uS1, vec3(uv, h.z), lod + 1.7).g * in_;
  // most of the square is empty: neither the insect nor its shadow comes near
  if (round1 < .004) { if (lift <= 0.) return vec4(0.); float far = log2(float(textureSize(uS1, 0).x)) - 3.4; vec2 q = turn * (v + SUN * mix(.04, .14, stand)) / BOX + .5; if (textureLod(uS1, vec3(q, h.z), far).g < .02) return vec4(0.); }
  vec4 b = textureLod(uS1, vec3(uv, h.z), max(0., lod - .35)); float cover = clamp((b.g - .05) * 1.1 * uGain, 0., 1.) * in_;
  // its shadow: from this point on the ground, go towards the light and see whether something stands in the way
  float dark = 0.; if (cover < .98) {
    float reach = mix(.05, uTaps > 1 ? .40 : .16, stand), n = float(uTaps); for (int i = 0; i < uTaps; i++) {
      float t = uTaps > 1 ? reach * (float(i) + .6) / n : mix(.045, .13, stand); vec2 q = turn * (v + SUN * t / RISE) / BOX + .5; if (max(abs(q.x - .5), abs(q.y - .5)) > .5) break; vec4 s = textureLod(uS1, vec3(q, h.z), lod + .8 + 3.2 * stand * t); float w = .95 * reach / n + t * .05, is = s.g;
      if (uTaps > 1) { vec4 g = textureLod(uS0, vec3(q, h.z), lod + .6); float card = .05, top = mix(card, g.z * HIGH, stand), low = mix(0., g.w * HIGH, stand); is = smoothstep(.15, .85, s.g) * smoothstep(-w, w, top - t) * smoothstep(-w, w, t - low + .35 * w) * mix(1., .55, stand * smoothstep(.03, .01, abs(s.a - .36))); }
      dark = mix(max(dark, is), 1. - (1. - dark) * (1. - is), .45 * stand); }
    dark *= lift * mix(.34, .44, stand); if (uTaps > 1) { float under = textureLod(uS1, vec3(uv, h.z), lod + 4.2).g; dark = max(dark, under * under * .5 * stand * in_); } // and it is darker right underneath
  }
  float s = dark * (1. - cover); vec3 sh = mix(uFloor, INK, .7); vec4 o = vec4(sh * s, s);
  if (cover > .003) {
  // which way the surface faces, as the screen sees it
  vec4 a = textureLod(uS0, vec3(uv, h.z), max(0., lod - .35));
  vec2 nl = a.xy * 2. - 1.004; vec3 n3 = vec3(nl.x * h.x - nl.y * h.y, nl.x * h.y + nl.y * h.x, 0.); n3.z = sqrt(max(.02, 1. - dot(n3.xy, n3.xy)));
  float glass = smoothstep(.82, .92, b.a), film = smoothstep(.03, .01, abs(b.a - .36)), white = mix(b.r, 1., smoothstep(.95, 1., b.a) * round_), shut = b.b * b.b, side = dot(n3.xy, SUN), ndh = max(dot(n3, HALF), 0.), ndl = max(dot(n3, LAMP), 0.);
  vec3 pale = mix(uGround, vec3(1.), .5), bounce = mix(uGround, INK, .35);
  // black stays black: light on it is a pale version of the ground, and never covers more than a small part
  float soft = pow(ndh, 7.) * mix(.40, .20, gloss), spot = pow(ndh, 48.) * .55 * (1. - gloss), open = mix(1., shut, .75);
  vec3 ink = mix(INK, pale, round_ * (soft * mix(.6, 1., big) + spot * big) * open * (1. - film));
  ink = mix(ink, bounce, round_ * smoothstep(.25, .95, 1. - n3.z) * clamp(-side + .1, 0., 1.) * mix(.35, .6, gloss) * open * big * (1. - film)); // the ground shines back at it from below
  if (edged > 0.) { float cut = 1. - smoothstep(.35, .75, textureLod(uS1, vec3(turn * (v + SUN * max(.011, 1.5 / px)) / BOX + .5, h.z), lod + .3).g); ink = mix(ink, mix(uGround, vec3(1.), .45), cut * edged * mix(.85, .35, round_) * smoothstep(26., 80., px) * (1. - film)); } // a thin line of light along whatever faces the lamp
  if (gloss > 0.) { float e = mix(.05, .007, gloss), pane = smoothstep(.972 - e, .972 + e, ndh) * mix(1., clamp(1.25 - 1.1 * side, 0., 1.), gloss), sky = smoothstep(.60 - e * 3., .60 + e * 3., side) * smoothstep(.90 + e * 2., .90 - e * 2., side); ink = mix(ink, mix(uGround, vec3(1.), .8), gloss * open * big * (1. - film) * (1. - glass) * max(pane * .92, sky * .26) * mix(.35, 1., smoothstep(.33, .42, b.a))); } // and at last the sky in its back, with an edge to it
  // white marks are cut into it: they darken towards the side that is turned away, in the colour of the ground
  float turned = clamp(.5 - side * .9, 0., 1.); vec3 chalk = mix(vec3(1.), mix(uGround, vec3(1.), .28), round_ * clamp(1.1 * turned * turned * turned + .22 * (1. - shut), 0., 1.) * (1. - .5 * glass)); chalk = mix(chalk, vec3(1.), glass * gloss * smoothstep(.96, .975, ndh));
  if (glass > 0.) chalk = mix(chalk, mix(uGround, vec3(1.), .55), glass * round_ * smoothstep(.1, .8, -side));
  vec3 col = mix(ink, chalk, white); col = mix(col, vec3(1.), h.w); cover *= mix(1., .82 + .18 * white, film * gloss);
  s = dark * (1. - cover); o = vec4(col * cover + sh * s, cover + s); }
  if (uHalo > 0.) { float r = smoothstep(.06, .5, round1) * uHalo * (1. - cover) * (1. - .55 * dark * 2.); o = vec4(mix(o.rgb, mix(uFloor, INK, dark * .6), r), mix(o.a, 1., r)); } // a breath of ground round each, so that black on black still parts
  return o * alpha;
}`;
// for the crowd: one point each, as in dust.js
const LIT_DUST = () => `#version 300 es
precision highp float; precision mediump sampler2DArray;
flat in vec3 vH; flat in vec4 vK; out vec4 o; uniform float uPx, uBoxOf, uAlpha;
${LIT_BODY}
void main() {
  vec2 v = (gl_PointCoord - .5) * uBoxOf; if (dot(v, v) > 1.3) discard; o = lit(v, vec4(vH, vK.x), uPx, 1.); if (o.a < .004) discard;
  if (vK.y > .5) { vec2 q = v - vH.xy * .62; float load = clamp((.15 - length(q)) * uPx, 0., 1.); o = mix(o, vec4(1.), load); } o *= uAlpha;
}`;
// for the few that can be told apart: a square each, painted in order
const LIT_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 aAt; layout(location=1) in vec4 aMore; // x, y, size and heading; step, white, alpha
uniform vec2 uView; out vec2 v; flat out vec4 h; flat out vec2 k;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; v = q * 1.12; h = vec4(cos(aAt.w), sin(aAt.w), aMore.x, aMore.y); k = vec2(aAt.z, aMore.z); vec2 p = (aAt.xy + v * aAt.z) / uView * 2. - 1.; gl_Position = vec4(p.x, -p.y, 0., 1.); }`;
const LIT_FS = () => `#version 300 es
precision highp float; precision mediump sampler2DArray;
in vec2 v; flat in vec4 h; flat in vec2 k; out vec4 o;
${LIT_BODY}
void main() { o = lit(v, h, k.x, k.y); if (o.a < .004) discard; }`;

class Light {
  constructor(gl) { this.gl = gl; this.shapes = new Map(); this.queue = []; this.busy = null; this.held = 0; this.dead = false; this.list = new Float32Array(8 * 64); }
  get able() { return !this.dead && typeof OffscreenCanvas !== 'undefined' && typeof CARVER === 'string'; }
  forget() { this.shapes.clear(); this.queue.length = 0; this.busy = null; this.held = 0; this.buf = null; }
  // the carver starts work the first time anyone needs it
  hand() {
    if (this.worker || !this.able) return this.worker; try { const url = URL.createObjectURL(new Blob([CARVER], { type: 'text/javascript' })); this.worker = new Worker(url); this.worker.onmessage = e => this.take(e.data); this.worker.onerror = e => { console.warn('[Swarm to Scale] no carver', e.message || ''); this.dead = true; this.worker = null; }; } catch (e) { this.dead = true; } return this.worker;
  }
  // one step of a walk has been carved
  take({ id, i, s0, s1 }) {
    const s = this.busy, gl = this.gl; if (!s || s.id !== id || gl.isContextLost()) return; const { n } = s; if (!s.a) { const levels = Math.floor(Math.log2(n)) + 1; [s.a, s.b] = [0, 1].map(() => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, n, n, 8); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, w, gl.CLAMP_TO_EDGE); return t; }); }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE5); for (const [t, d] of [[s.a, s0], [s.b, s1]]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); if (i === 7) gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
    if (i === 7) { s.ok = true; s.born = performance.now(); this.busy = null; this.next(); }
  }
  next() { if (this.busy || !this.queue.length || !this.hand()) return; const s = this.busy = this.queue.shift(); this.worker.postMessage({ id: s.id, name: s.name, n: s.n }); }
  // The shape of a creature, fine enough for this many pixels; or the next best there is; or nothing yet.
  shape(name, px) {
    if (!this.able) return null; const n = px <= 60 ? 128 : px <= 170 ? 256 : 512, key = name + '|' + n, now = performance.now(); let s = this.shapes.get(key); if (s) { s.used = now; if (s.ok) return s; }
    else { s = { id: this.ids = (this.ids || 0) + 1, name, kind: name.split('~')[0], n, ok: false, used: now, bytes: n * n * 8 * 2 * 4 * 1.33 }; this.shapes.set(key, s); this.held += s.bytes; this.queue.push(s); this.queue.sort((a, b) => a.n - b.n); this.room(); this.next(); }
    let best = null; for (const q of this.shapes.values()) if (q.ok && q.kind === s.kind && (!best || (q.name === name) > (best.name === name) || ((q.name === name) === (best.name === name) && Math.abs(q.n - n) < Math.abs(best.n - n)))) best = q; if (best) best.used = now; return best;
  }
  // whatever has not been looked at for longest makes way
  room() { while (this.held > 9e7) { let old = null; for (const s of this.shapes.values()) if (s !== this.busy && s.used < performance.now() - 4000 && (!old || s.used < old.used)) old = s; if (!old) return; this.shapes.delete(`${old.name}|${old.n}`); this.queue = this.queue.filter(q => q !== old); this.held -= old.bytes; if (old.a) { this.gl.deleteTexture(old.a); this.gl.deleteTexture(old.b); } } }
  // how far along this one is: a kind that has come up a few tiers is a little ahead of the rest
  lookOf(name, look, s) { const t = Math.floor(grownBy(name)), k = look + Math.min(1, 0.2 * (t - 1)) * Math.min(1, look), in_ = Math.min(1, (performance.now() - (s.first ?? (s.first = this.seen(s)))) / 1600); return Math.min(7, k) * in_ * in_ * (3 - 2 * in_); }
  // everyone comes up slowly once more
  dawn() { this.kinds = new Map(); for (const s of this.shapes.values()) { s.first = undefined; s.born = performance.now(); } }
  // the first shape of its kind comes up slowly; a finer or newer one simply takes over
  seen(s) { const l = this.kinds || (this.kinds = new Map()), t = l.get(s.kind); if (t !== undefined) return t; l.set(s.kind, s.born); return s.born; }
}
