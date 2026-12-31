// The crowd. Everything too small to need a mind of its own is drawn here, on the graphics card:
// one point per bug, with its place worked out in the vertex shader from the time and four random
// numbers. Nothing is simulated or uploaded per frame, so a hundred thousand cost about as much
// as one. If WebGL 2 is missing or misbehaves, the field draws a smaller crowd by itself.

const DUST_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aS;
uniform vec4 uRoom;       // this kind's chamber: centre, radius, and the shape of its wall
uniform vec4 uPath;       // the bend and the far end of the path it treads
uniform vec4 uTrail[3];   // far end of each foraging line, and how much of it has formed
uniform vec4 uRaid;       // what is being eaten: centre, radius, how many have arrived
uniform vec4 uHand;       // a finger on the ground, the same way
uniform vec4 uRing;       // a wave through the crowd: radius, width, push, whiteness
uniform vec4 uSalt;
uniform vec4 uLand;       // the border: half width, half height, and whether these are soldiers who walk it
uniform vec3 uCam;        // the point in the middle of the screen, and the zoom
uniform vec2 uView, uHome, uGuard;
uniform float uT, uDpr, uSize, uBox, uFront, uFade, uCarry, uEgg, uCount, uPack, uMark;
uniform vec3 uDent;       // where a rival pushes the border in: angle, depth
uniform vec4 uForm;       // a shape the crowd makes: which one, how far along, how large
uniform int uFirst;
out vec3 vH; out float vWhite, vLoad, vTone, vMark;

float ease(float k) { k = clamp(k, 0., 1.); return k * k * (3. - 2. * k); }
// two lanes along a curve: out on one side, back on the other
vec2 lane(vec2 a, vec2 c, vec2 b, float t, vec4 s, float speed, float wide) {
  float len = max(distance(a, c) + distance(c, b), 1.), f = fract(s.x + t * speed / len), o = s.z < .5 ? 1. : 0.; f = mix(1. - f, f, o); float g = 1. - f;
  vec2 d = 2. * g * (c - a) + 2. * f * (b - c); d = vec2(-d.y, d.x) / max(length(d), 1e-3);
  return g * g * a + 2. * g * f * c + f * f * b + d * ((o * 2. - 1.) * (1.5 + uSize * .45) + (s.y - .5) * wide + 2.5 * sin(f * 17. + s.y * 3.));
}
vec2 place(float t, vec4 s, float id) {
  float ph = s.y * 6.28318, way = s.z < .84 ? 1. : -1., quick = .6 + .8 * fract(s.z * 3.7), pace = (13. + uSize * 1.3) * quick; vec2 p;
  if (uLand.z > 0. && s.w >= .14 && s.w < .66) { // soldiers, round the border
    float b = ph + way * t * pace * .9 / max(uLand.x, 1.), q = atan(sin(b - uDent.x), cos(b - uDent.x)) / .42, R = 1. + .05 * sin(b * 5. + uT * .2) + .03 * sin(b * 9. - uT * .13) - uDent.y * exp(-q * q);
    p = uLand.z > 1.5 ? uHome + vec2(cos(b) * uLand.x * 1.12, uLand.w - fract(s.z * 11.3) * (5. + uSize * 1.4)) : uHome + vec2(cos(b), sin(b)) * uLand.xy * R + (vec2(s.x, fract(s.z * 11.3)) - .5) * (5. + uSize * 1.5);
  } else if (s.w >= .14 && s.w < .4) p = lane(uRoom.xy, uPath.xy, uPath.zw, t, s, pace * 1.7, 5. + uSize * 1.4); // walkers, along the path
  else { // the rest mill about in their chamber
    float r = uRoom.z * sqrt(s.x) * (.88 + .12 * fract(s.w * 5.31)), a = ph + way * t * pace / (r + 9.); r *= 1. + .07 * sin(3. * a + uRoom.w) + .05 * sin(5. * a - uRoom.w * 2.);
    vec2 q = vec2(cos(a), sin(a)) * r, k = q * 6. / max(uRoom.z, 1.); p = uRoom.xy + q + uRoom.z * .075 * vec2(sin(k.y * 1.3 + t * .5) + sin(k.x * .8 + k.y - t * .37), cos(k.x * 1.2 - t * .43) + sin(k.y * .9 - k.x * .7 + t * .31));
    p += uSize * .4 * vec2(sin(t * 2.3 + ph * 5.), cos(t * 1.9 + ph * 9.));
    if (uPack > 0.) { // bugs you can tell apart stand shoulder to shoulder and shuffle about, instead of piling up at random
      float n = max(uCount, 1.), e = sqrt((id + .5) / n), b = id * 2.399963 + .3 * sin(t * .09 + uRoom.w), R = uRoom.z * e * (1. + .07 * sin(3. * b + uRoom.w) + .05 * sin(5. * b - uRoom.w * 2.)), step_ = uRoom.z * 1.77 / sqrt(n), w = .55 + .7 * s.x;
      p = mix(p, uRoom.xy + vec2(cos(b), sin(b)) * R + min(step_ * .55, uSize) * vec2(sin(t * w + ph) + .4 * sin(t * w * 2.3 + ph * 3.), cos(t * w * 1.13 + ph * 2.) + .4 * cos(t * w * 1.9 + ph * 5.)), uPack);
    }
  }
  if (s.w < .07) { float b = ph * 3. + way * t * 1.3; p = mix(p, uRaid.xy + uRaid.z * (.2 + 1.15 * sqrt(s.x)) * vec2(cos(b), sin(b)), ease(uRaid.w * 1.7 - s.y * .7)); }
  else if (s.w < .14 && uLand.z < .5) { vec4 T = uTrail[int(min((s.w - .07) * 42.8, 2.))]; p = mix(p, lane(uHome, (uHome + T.xy) * .5, T.xy, t, s, 34. + uSize * 2.5, 4. + uSize), ease(T.z * 1.7 - s.x * .7)); }
  if (uForm.y > 0.) { // now and then everyone joins in
    float u = fract(s.x * 3.17 + s.z), v = s.y, a = u * 6.28318 + t * .06, r = uForm.z; vec2 f;
    if (uForm.x < .5) f = vec2(cos(a), sin(a)) * r * (.86 + .14 * v);                                                   // a ring
    else if (uForm.x < 1.5) { float w = u * 15.7; f = vec2(cos(w + t * .25), sin(w + t * .25)) * r * (.12 + .88 * u) + (v - .5) * r * .1; }   // a spiral
    else if (uForm.x < 2.5) { f = v < .45 ? vec2(cos(a), sin(a) * .5) * r * (.94 + .06 * s.w) : vec2(cos(a), sin(a)) * r * .3 * sqrt(s.w); }  // an eye
    else if (uForm.x < 3.5) f = vec2((u * 2. - 1.) * r * 1.1, sin(u * 12.6 + t * .8) * r * .28 + (floor(v * 3.) - 1.) * r * .42);              // three waves
    else { float k = 1. - .5 * abs(cos(a * 2.5)); f = vec2(cos(a), sin(a)) * r * k * (.8 + .2 * v); }                                         // a star
    p = mix(p, uHome + f, ease(uForm.y * 1.9 - s.w * .9));
  }
  if (uHand.w > 0.) { float b = ph + way * t * .5; p = mix(p, uHand.xy + uHand.z * sqrt(s.x) * vec2(cos(b), sin(b)), ease(uHand.w * 1.8 - fract(s.z * 7.13) * .8)); }
  return p;
}
void main() {
  vec4 s = fract(aS + uSalt); float id = float(gl_VertexID - uFirst);
  vec2 p = place(uT, s, id), d = place(uT + .05, s, id) - p;
  // the newest grow in where they stand, or run out from the egg if they were just hatched
  float born = clamp((uFront - id) / (uFront * .3 + 50.), 0., 1.), o = mix(1., 1. - (1. - born) * (1. - born), uEgg); if (born < 1.) d = mix(p - uHome, d, mix(1., born * born, uEgg)); p = mix(uHome, p, o);
  vec2 c = p - uHome; float far = max(length(c), 1.), w = exp(-pow((far - uRing.x) / uRing.y, 2.)); p += c / far * w * uRing.z;
  if (dot(d, d) < 1e-7) d = vec2(cos(s.y * 6.28318 + uT * .2), sin(s.y * 6.28318 + uT * .2)); // standing still, but still facing somewhere
  float l = max(length(d), 1e-5), scale = uFade * min(1., born * 6.);
  vH = vec3(d / l, floor(fract(uT * (13. + uSize * 1.3) * .75 / max(uSize, .6) + s.y * 7.) * 4.)); vWhite = w * uRing.w; vTone = fract(s.z * 19.7 + s.x * 5.1);
  // insects too small to show the marks of their strain still catch the light
  vMark = fract(s.z * 31.3 + s.y * 7.7) < uMark ? 1. : 0.;
  // what is carried home: from the foraging lines by everyone, along the path by drones
  float line = s.w >= .07 && s.w < .14 && uLand.z < .5 && s.z >= .5 ? uTrail[int(min((s.w - .07) * 42.8, 2.))].z : 0.; vLoad = line > .6 || (uCarry > .5 && s.w >= .14 && s.w < .4 && s.z < .5) ? 1. : 0.;
  vec2 at = ((p - uCam.xy) * uCam.z) / uView * 2.; gl_Position = vec4(at.x * uGuard.x, -at.y * uGuard.y, 0., 1.);
  gl_PointSize = scale < .02 ? 0. : max(1., uBox * uSize * uCam.z * scale * uDpr);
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
  vec2 at = vec2((q.x + .5 + vH.z) * .25, q.y + .5); vec4 t = min(texture(uTex, at) * uGain, 1.); t.rgb = min(t.rgb, t.a);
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
    this.cv = canvas; this.ok = false; this.drawn = 0; this.kinds = new Map(); this.trail = []; this.seeds = 0; this.key = 'swarm-to-scale:gpu';
    // if the last visit died while the shaders were being built, leave the card alone for a day
    let note = 0; try { note = +localStorage.getItem(this.key) || 0; } catch (e) { } if (Date.now() - note < 864e5) return;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) return;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; this.programs = null; this.kinds.clear(); this.seeds = 0; this.buf = null; }); canvas.addEventListener('webglcontextrestored', () => this.build());
    addEventListener('pagehide', () => this.note(0)); this.build();
  }
  note(v) { try { v ? localStorage.setItem(this.key, String(v)) : localStorage.removeItem(this.key); } catch (e) { } }

  build() {
    const gl = this.gl; this.par = gl.getExtension('KHR_parallel_shader_compile'); this.note(Date.now()); this.max = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
    this.programs = [DUST_SPRITE, DUST_SPECK].map(fs => { const P = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, DUST_VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); } gl.linkProgram(P); return { P, u: null }; });
  }
  // the shaders are built in the background; until then the field manages without
  ready() {
    if (this.ok) return true; const gl = this.gl; if (!gl || !this.programs || gl.isContextLost()) return false;
    if (this.par ? this.programs.some(p => !gl.getProgramParameter(p.P, this.par.COMPLETION_STATUS_KHR)) : !this.waited) { this.waited = true; return false; }
    for (const p of this.programs) {
      if (!gl.getProgramParameter(p.P, gl.LINK_STATUS)) { console.warn('[Swarm to Scale]', gl.getAttachedShaders(p.P).map(s => gl.getShaderInfoLog(s)).join(' ').slice(0, 500), gl.getProgramInfoLog(p.P)); this.programs = null; this.note(0); return false; }
      p.u = {}; for (let i = 0, n = gl.getProgramParameter(p.P, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p.P, i).name; p.u[name.replace('[0]', '')] = gl.getUniformLocation(p.P, name); }
    }
    this.note(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); return (this.ok = true);
  }
  grow(n) { // four random numbers per bug, shared by every kind
    if (n <= this.seeds) return; const gl = this.gl, size = Math.min(1 << 20, Math.max(65536, 2 ** Math.ceil(Math.log2(n)))), data = new Uint16Array(size * 4); let r = (Math.random() * 4294967295) >>> 0 || 1;
    for (let i = 0; i < data.length; i++) { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; data[i] = r >>> 8; }
    if (this.buf) gl.deleteBuffer(this.buf); this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 0, 0); this.seeds = size;
  }
  // four steps of a walk, in one picture. A finer one is made when you look closely.
  kind(name, fine) {
    const key = fine ? name + '+' : name; let k = this.kinds.get(key); if (k) return k; if (this.made >= 2) return null; this.made++;
    const gl = this.gl, px = fine ? 384 : 96, c = document.createElement('canvas'); c.width = px * 4; c.height = px; const x = c.getContext('2d');
    for (let i = 0; i < 4; i++) { x.setTransform(px / 1.7, 0, 0, px / 1.7, px * (i + 0.5), px / 2); drawBug(x, name, i / 4 * TAU, INK, PALE); }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    k = { tex }; this.kinds.set(key, k); return k;
  }
  salt(name) { let q = 7; for (const ch of name) q = (q * 31 + ch.charCodeAt(0)) % 9973; return [q / 9973, (q * 7.13) % 1, (q * 3.77) % 1, (q * 5.31) % 1]; }

  // groups: { name, dust (how many now), front (how far the birth wave has got), army, hatch, makes }
  draw(f, groups) {
    const gl = this.gl, W = f.cv.width, H = f.cv.height, z = f.cam.z; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.made = 0;
    // points vanish when their middle leaves the view, so the view is made a little larger than the canvas
    const guard = Math.min(520, Math.floor(this.max / 2)); gl.viewport(-guard, -guard, W + guard * 2, H + guard * 2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.drawn = 0;
    const list = groups.filter(g => g.dust >= 1 && f.colony.room(g.name)).sort((a, b) => a.size - b.size); if (!list.length) return;
    this.grow(list.reduce((a, g) => Math.max(a, g.dust), 0)); let first = 0, last = null; const wave = f.wave, hand = f.gather;
    for (const g of list) {
      const size = f.seen(g), fade = 1 - clamp((size - 210) / 90, 0, 1); if (fade <= 0) continue; const n = Math.min(Math.floor(g.dust), this.seeds); if (first + n > this.seeds) first = 0;
      const k = size >= 7 ? this.kind(g.skin, size * f.dpr > 90) || this.kind(g.skin) || this.kinds.get(g.skin) || this.kinds.get(g.name) : null, p = this.programs[k ? 0 : 1], u = p.u, box = k ? 1.7 : 1.5, c = f.colony.room(g.name);
      if (last !== p) {
        last = p; gl.useProgram(p.P); gl.uniform4fv(u.uTrail, f.lines); gl.uniform4f(u.uRaid, f.hunt.x, f.hunt.y, f.hunt.r, f.hunt.k); gl.uniform4f(u.uHand, hand.x, hand.y, hand.r, hand.k); gl.uniform2f(u.uView, f.w, f.h); gl.uniform2f(u.uHome, f.hx, f.hy); gl.uniform3f(u.uDent, f.extra.rival ? f.extra.rival.side : 0, f.side ? 0 : f.dent(), 0); gl.uniform4f(u.uForm, f.form ? f.form.shape : 0, f.form ? f.form.k : 0, Math.min(f.landX, f.landY) * 0.82, 0); gl.uniform3f(u.uCam, f.cam.x, f.cam.y, z); gl.uniform2f(u.uGuard, W / (W + guard * 2), H / (H + guard * 2)); gl.uniform1f(u.uT, f.t); gl.uniform1f(u.uDpr, f.dpr);
        gl.uniform4f(u.uRing, wave ? wave.r : -999, wave ? wave.w : 1, wave ? wave.push : 0, wave ? wave.white : 0); gl.uniform3fv(u.uGround, f.floorRGB());
      }
      gl.uniform4f(u.uRoom, f.hx + c.x, f.hy + c.y, c.r, c.seed); gl.uniform4f(u.uPath, f.hx + c.qx, f.hy + c.qy, f.hx + c.ex, f.hy + c.ey); gl.uniform4f(u.uLand, f.landX, f.landY, g.army ? f.side ? 2 : 1 : 0, f.side ? f.surface() : 0); gl.uniform1f(u.uCarry, g.makes === 'meat' ? 1 : 0); gl.uniform1f(u.uFade, fade);
      gl.uniform4fv(u.uSalt, this.salt(g.name)); gl.uniform1f(u.uSize, size / z); gl.uniform1f(u.uBox, box); gl.uniform1f(u.uPx, box * size * f.dpr); gl.uniform1f(u.uGain, 1 + clamp((20 - size * f.dpr) / 24, 0, 0.5)); gl.uniform1f(u.uHalo, k ? 2.6 * clamp((size - 6) / 5, 0, 1) : 0.6 * clamp((box * size * f.dpr - 3.5) / 5, 0, 1)); gl.uniform1f(u.uCount, n); gl.uniform1f(u.uMark, /~lantern/.test(g.skin) ? 0.3 : /~(?!guard)/.test(g.skin) ? 0.08 : 0); gl.uniform1f(u.uPack, g.army ? 0 : clamp((g.size - 4) / 4, 0, 1)); gl.uniform1f(u.uFront, g.front); gl.uniform1i(u.uFirst, first);
gl.uniform1f(u.uEgg, g.hatch > 0 || f.flood ? 1 : 0);
      if (k) gl.bindTexture(gl.TEXTURE_2D, k.tex); gl.drawArrays(gl.POINTS, first, n); this.drawn += n; first = (first + n) % Math.max(1, this.seeds - 1);
    }
  }
}
