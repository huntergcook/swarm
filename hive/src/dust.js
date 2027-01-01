// The crowd. Everything too small for the page to think about one by one lives here, on the graphics card.
// Each insect has a place, a heading, a speed and a stride of its own, packed into one pixel of a texture. It looks
// at where it ought to be, turns that way as fast as its legs allow and walks. Nothing is ever put somewhere:
// if a chamber moves, a tunnel closes or a mother wanders off, they notice and walk. If WebGL 2 is missing
// or misbehaves, the field draws a smaller crowd by itself.
//
// The small ones only think a dozen or two times a second. In between, each is drawn a little further along the way it
// was already walking, which is exactly where its next thought will find it, so the motion is as smooth as the screen.

const CROWD_W = 1024, CROWD_MOST = 2e6; // insects to a row of the texture, and the most there can ever be
const DUST_COMMON = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2D;
uniform usampler2D uS; uniform uint uSalt;
uvec4 pcg(uvec4 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> 16u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; return v; }
vec4 dice(int id, uint k) { return vec4(pcg(uvec4(uint(id), uSalt, k, 77u)) >> 8u) / 16777216.; }
const float TAU = 6.2831853;
vec2 dir(float a) { return vec2(cos(a), sin(a)); }
float turn(int id, uint by) { return float((uint(id) * by + 2147483648u) >> 8u) / 16777216.; } // so many steps round a circle, without losing count
float ease(float k) { k = clamp(k, 0., 1.); return k * k * (3. - 2. * k); }
// one insect in one pixel: x and y; heading and speed, 16 bits each; then its progress along a tunnel (15 bits),
// step of the walk (8), how far it has grown (6), what it is up to (2) and whether it is carrying something (1)
struct Bug { vec2 p; float ang, v, f, walk, grow; uint mode, load; };
Bug unpack(uvec4 t) { return Bug(uintBitsToFloat(t.xy), float(t.z >> 16u) * (TAU / 65536.), float(t.z & 65535u) / 128., float(t.w >> 17u) / 16384., float((t.w >> 9u) & 255u) / 64., float((t.w >> 3u) & 63u) / 63., (t.w >> 1u) & 3u, t.w & 1u); }
`;
const CROWD_VS = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
// one thought each
const CROWD_FS = DUST_COMMON + `
uniform sampler2D uMums;      // where the mothers are that you can tell apart
uniform int uCount, uLive, uKeep, uSides, uRow, uBirth;
uniform float uDt, uT, uSize, uPack, uN, uCarry, uQuick, uJit, uWide, uFlow, uFile;
uniform vec2 uHome, uShift; // the egg, and how far the whole picture has slid
uniform vec4 uRoom;           // where it lives: centre and radius
uniform vec4 uWall[8];        // and how far the wall has been dug in thirty-two directions, in shares of that
uniform vec4 uWay;            // the tunnel that room was dug from: the bend, and the far end
uniform vec4 uWayK;           // radius at the far end, how much has been dug, length, width
uniform vec2 uMum;            // first mother in the list, and how many
uniform vec4 uUp, uUpWay, uUpWall[8]; // the mother's room, the tunnel from it to this one (the bend, its width), and its wall
uniform vec4 uSide[8], uSideK[8]; // side pockets: end and bend; how much is dug, size
uniform vec4 uTrail, uTrailK; // a way out to where the food is: from, to; whether it is open (1) or they are coming home (.5), for how long, and the bend
uniform vec4 uFood, uForm, uLand, uRim[24]; // the border, in ninety-six directions
layout(location=0) out uvec4 o;

float rim(float a) { float t = fract(a / TAU) * 96.; int i = int(t) % 96, j = (i + 1) % 96; return mix(uRim[i >> 2][i & 3], uRim[j >> 2][j & 3], fract(t)); }
float wall(float a, float seed) { float t = fract(a / TAU) * 32.; int i = int(t) % 32, j = (i + 1) % 32; return mix(uWall[i >> 2][i & 3], uWall[j >> 2][j & 3], fract(t)); }
// along a tunnel and back, keeping to one side of it; f runs 0 to 1 out and 1 to 2 home
vec2 on(vec2 A, vec2 Q, vec2 B, float ra, float rb, float len, float wide, vec4 s, float f) {
  float q = f < 1. ? f : 2. - f, g = 1. - q; vec2 d = 2. * g * (Q - A) + 2. * q * (B - Q); d = vec2(-d.y, d.x) / max(length(d), 1e-3);
  float a = ease(1. - q * len / max(ra * .9, 1.)), b = ease(1. - g * len / max(rb * .9, 1.));
  return g * g * A + 2. * g * q * Q + q * q * B + d * ((f < 1. ? 1. : -1.) * wide * .2 + (s.y - .5) * wide * .32 + sin(uT * (2.2 + 2. * s.x) + s.z * 40.) * wide * .07) + a * dir(s.x * TAU) * sqrt(s.y) * ra * .62 + b * dir(s.z * TAU) * sqrt(s.x) * rb * .62;
}
float upWall(float a) { float t = fract(a / TAU) * 32.; int i = int(t) % 32, j = (i + 1) % 32; return mix(uUpWall[i >> 2][i & 3], uUpWall[j >> 2][j & 3], fract(t)); }
void main() {
  int id = int(gl_FragCoord.y) * ${CROWD_W} + int(gl_FragCoord.x); if (id >= uCount) { o = uvec4(0u); return; }
  vec4 s = dice(id, 1u), z = fract(s.yzwx * vec4(17.13, 29.71, 41.93, 53.37) + s.wxyz * 7.);
  vec4 room = uRoom, way = uWay, wk = uWayK; bool army = uLand.z > 0., fresh = id >= uLive; Bug b = Bug(vec2(0.), 0., 0., z.x * 2., z.y * 4., 0., 0u, 0u);
  if (!fresh) { b = unpack(texelFetch(uS, ivec2(gl_FragCoord.xy), 0)); b.p += uShift + dir(b.ang) * b.v * uDt; b.walk += b.v * uDt / (uSize * .13 + .35); } // where it has walked to since
  vec2 p = b.p; uint mode = b.mode; float f = b.f, grow = b.grow, load = 0.; // mode: 0 at home, 1 newly hatched and on the way there, 2 hunting
  float quick = .65 + .7 * fract(s.z * 3.7), burst = dice(id, uint(floor(uT * 1.7 + z.z * 9.)) * 2u + 40u).x, pace = (13. + uSize * 1.3) * quick * uQuick * (burst < .13 ? .12 : .62 + .75 * burst), hurry = 1.; // they go in bursts, and stop now and then to feel about

  // at home: a spot of its own, and little walks round it with a rest after each
  float R = room.z, tau = 2.5 + 6. * z.y, epoch = floor(uT / tau + z.z * 7.); vec4 w = dice(id, uint(epoch) * 2u + 11u); vec2 T, face = vec2(0.), A = room.xy, Q = way.xy, B = way.zw; float ra = R, rb = wk.x, len = wk.z, wide = wk.w; bool walks = false;

  if (fresh && uBirth > 0) { mode = army ? 0u : 1u; f = 1.; p = army ? A + dir(z.x * TAU) * R * .6 * sqrt(z.y) : on(A, Q, B, ra, rb, len, wide, s, 1.); b.ang = z.y * TAU;
    if (army && uLand.z > 1.5 && s.w >= .14 && s.w < .66) { f = .49 + .02 * z.x; p = vec2(uHome.x + (z.y - .5) * 14., uLand.w); b.ang = z.x < .5 ? 0. : 3.14159265; } } // seen from the side, those who walk the surface come up by the shaft
  if (mode == 1u) { walks = wk.y > .3; if (!walks || f >= 1.97 || f < .9) { mode = 0u; walks = false; f = 0.; } }
  bool home = !walks, patrol = false;
  if (home && army && s.w >= .14 && s.w < .66) { // soldiers walk the border
    patrol = true;
    if (uLand.z < 1.5 && !(fresh && uBirth == 0)) { float g = f * 3.14159265; vec2 q = p - uHome; if (distance(q, dir(g) * uLand.xy * rim(g)) > 170. + uSize * 3.) f = 2. * fract(atan(q.y, q.x) / TAU); } // from wherever they are, straight out to the nearest stretch of it
    float g = f * 3.14159265, E = rim(g); T = uLand.z > 1.5 ? uHome + vec2(cos(g) * uLand.x * 1.1, uLand.w - z.x * (uWide + uSize * 1.4)) : uHome + dir(g) * uLand.xy * E + (z.xw - .5) * (uWide + uSize * 1.5); if (distance(p, T) < 9. + uSize * 1.2 + pace * uDt) f = mod(f + (s.z < .84 ? 1. : -1.) * pace * 1.05 * uDt / (uLand.x * (uLand.z > 1.5 ? 1. : E)) / 3.14159265, 2.); hurry = 1.25; home = false;
  } else if (home && (s.w < .07 || (!army && s.w < .14))) { // out to where the food is, once a scout has been; a few seconds apart; and home with what they can carry
    if (mode == 2u) mode = 0u; bool open = uTrailK.x > .75; if (uTrailK.x < .25 || (f < .03 && (!open || z.w * 24. > uTrailK.y))) f = 0.;
    else { A = uTrail.xy; B = uTrail.zw; Q = uTrailK.zw; rb = uFood.z; len = distance(A, Q) + distance(Q, B); wide = 9.; walks = true; home = false; hurry = 1.5; if (!open && f < 1.) f = 2. - f; load = f >= 1. && uFood.w < .5 ? 1. : 0.;
      if (s.w < .07 && open && f > .96) { mode = 2u; f = .97; walks = false; T = uFood.xy + uFood.z * (.45 + .75 * sqrt(s.x)) * dir(s.y * TAU + (w.x - .5) * 1.6); face = uFood.xy; load = 0.; } }
  }
  // whoever is in the tunnel already goes through with it, even if it is getting too crowded for so many
  else if (home && s.w < (army ? .14 : .35) && (army || s.w < .14 + .21 * uFile || (f > .03 && f < 1.97))) { walks = wk.y > .4; home = !walks; load = walks && uCarry > .5 && f < 1. && z.w < .6 ? 1. : 0.; hurry = 1.3; } // up and down the tunnel, and what they carry goes to whoever is at the other end
  else if (home && !army && s.w < .5 && uMum.y > 0. && !(fresh && uBirth == 0) && distance(p, uUp.xy) > uUp.z * 1.18 + 6.) { // on the way to attend her, by the tunnel
    if (mode != 3u) { mode = 3u; f = 1.; } A = uUp.xy; B = room.xy; Q = uUpWay.xy; ra = uUp.z; rb = R; len = distance(A, Q) + distance(Q, B); wide = uUpWay.z; walks = true; home = false; hurry = 1.5;
  } else if (home && !army && s.w < .5 && uMum.y > 0.) { // in attendance: a ring round her, wherever she is
    mode = 0u; vec4 mum = texelFetch(uMums, ivec2(int(uMum.x + min(floor(z.x * uMum.y), uMum.y - 1.)), uRow), 0); T = mum.xy + dir(s.y * TAU + (w.x - .5) * 1.1) * (mum.z * .5 + uSize * (.55 + 1.1 * s.x) + 1.5); vec2 q = T - uUp.xy; T = uUp.xy + q * min(1., max(uUp.z * upWall(atan(q.y, q.x)) * .97 - uSize * .4, 3.) / max(length(q), 1e-3)); face = mum.xy; hurry = 1.6; home = false;
  } else if (home && !army && s.w < .58 && uSides > 0) for (int i = 0; i < 8; i++) { if (i >= uSides) break; int j = (int(z.x * float(uSides)) + i) % uSides; if (uSideK[j].y > .95) { B = uSide[j].xy; Q = uSide[j].zw; rb = uSideK[j].z; len = distance(A, Q) + distance(Q, B); wide = 5.; walks = true; home = false; break; } }
  if (home) {
    if (!army && s.w >= .14 && s.w < .35) f = 0.;
    if (uPack > .5) { float g = turn(id, 2447445414u) * TAU + room.w; T = dir(g) * R * .97 * sqrt(turn(id, 3242174889u)) * wall(g, room.w) + (dir(s.x * TAU) * sqrt(s.y) * 1.15 + dir(w.y * TAU) * sqrt(w.x)) * min(R * .8 / sqrt(max(1., uN)), uSize * 1.2); float l = length(T); T *= min(1., R * .97 * wall(atan(T.y, T.x), room.w) / max(l, 1e-3)); } // evenly spread but in no pattern, however many of them there are, and nobody has to move up when one more is hatched
    else { float r = R * sqrt(s.x), g = s.y * TAU; T = dir(g) * r + dir(w.y * TAU) * sqrt(w.x) * min(R * .34, 9. + uSize * 2.2); float l = length(T), g2 = atan(T.y, T.x); T *= min(l, R * .97) / max(l, 1e-3) * wall(g2, room.w); }
    T += room.xy;
    if (uFlow > .5) { // where the room is many times wider than they are long they are carried along by each other, like something poured out: they turn slowly round the room, and crowd together and thin out in waves that pass through them
      vec2 k = sqrt(s.x) * dir(s.y * TAU) + dir(w.y * TAU) * sqrt(w.x) * min(.2, (5. + uSize * 1.5) / max(R, 1.)); float t = uT * .05 + (z.x - .5) * .16, h = room.w, a = .9 * sin(t * 3. + length(k) * 2.2 + h) + .4 * (sin(k.x * 3.1 + t * 2.3 + h) + cos(k.y * 2.7 - t * 1.7)); k = vec2(k.x * cos(a) - k.y * sin(a), k.x * sin(a) + k.y * cos(a));
      vec2 e = dir(h + t * .9), g = dir(h * 2.3 + 2. - t * .7), i = dir(h * 3.7 + 4. + t * .5); float in_ = 1. - smoothstep(.55, 1., length(k)) * .85; k += in_ * (.2 * e * sin(dot(k, e) * 3.9 + t * 4. + 1.2 * k.x) + .085 * g * sin(dot(k, g) * 6.7 - t * 5. + h + 1.6 * k.y) + .028 * i * sin(dot(k, i) * 12. + t * 6. + h * 2.));
      T = room.xy + k / max(1., length(k)) * R * (.98 - .06 * z.y * z.y) * wall(atan(k.y, k.x), 0.); hurry = 1.15; }
  }
  if (uForm.y > 0. && uForm.y * 1.9 - s.w * .9 > .5) { // now and then everyone joins in
    float u = fract(s.x * 3.17 + s.z), k = s.y, g = u * TAU + uT * .06, r = uForm.z; vec2 q;
    if (uForm.x < .5) q = dir(g) * r * (.86 + .14 * k); else if (uForm.x < 1.5) { float e = u * 15.7; q = dir(e + uT * .12) * r * (.12 + .88 * u) + (k - .5) * r * .1; } else if (uForm.x < 2.5) q = k < .45 ? vec2(cos(g), sin(g) * .5) * r * (.94 + .06 * s.w) : dir(g) * r * .3 * sqrt(s.w); else if (uForm.x < 3.5) q = vec2((u * 2. - 1.) * r * 1.1, sin(u * 12.6 + uT * .3) * r * .28 + (floor(k * 3.) - 1.) * r * .42); else q = dir(g) * r * (1. - .5 * abs(cos(g * 2.5))) * (.8 + .2 * k);
    T = uHome + q; walks = false; load = 0.; hurry = 2.6; face = vec2(0.);
  }
  bool leaving = id >= uKeep; if (leaving) grow -= uDt * 1.7;
  if (walks) { len = max(len, 8.); T = on(A, Q, B, ra, rb, len, wide, s, f); if (distance(p, T) < 7. + uSize * 1.1 + pace * hurry * uDt) { f += pace * hurry * 1.1 * uDt / len; if (f >= 2.) f = (mode & 1u) == 1u ? 1.9999 : f - 2.; T = on(A, Q, B, ra, rb, len, wide, s, f); } }

  if (!patrol) { vec2 q = (T - uHome) / uLand.xy; float l = length(q); if (l > .4 && uLand.z < 1.5) T = uHome + (T - uHome) * min(1., .965 * rim(atan(q.y, q.x)) / l); } // nobody who is not a soldier crosses the border
  if (fresh && uBirth == 0) { p = T; b.ang = z.y * TAU; grow = 1.; } if (!leaving) grow = min(1., grow + uDt * 1.7);
  vec2 d = T - p; float far = length(d), rest = .8 + uSize * .12, top = min(pace * hurry * (1. + clamp((far - 30.) / 70., 0., 1.2)), (62. + uSize * 1.5) * (.8 + .4 * s.x) * (uQuick > 1.71 ? 1.7 : 1.)), go = far < rest ? 0. : top * min(1., far / (5. + uSize * .5 + top * uDt)), to = atan(d.y, d.x), still = 0.; if (patrol || !walks) to += (.55 * sin(uT * (.5 + .7 * s.x) + z.y * 40.) + .3 * sin(uT * (1.3 + s.y) + z.w * 40.)) * clamp((far - 50.) / 70., 0., 1.); // nobody crosses open ground in a straight line
  if (far < rest && face != vec2(0.)) { vec2 q = face - p; to = atan(q.y, q.x); still = 1.; }
  float q = atan(sin(to - b.ang), cos(to - b.ang)), v = b.v; if (go > 0. || still > 0.) b.ang += clamp(q, -1., 1.) * min(1., uDt * (5. + 26. / (uSize + 4.))); go *= max(.12, cos(q)); v += (go - v) * min(1., uDt * 7.);
  // rounded up or down by a throw of the dice that comes out even, so nobody is slowed down by the rounding
  float j = fract(float(id & 65535) * .61803399 + uJit); o = uvec4(floatBitsToUint(p), (uint(mod(b.ang, TAU) * (65536. / TAU) + j) & 65535u) << 16u | uint(clamp(v * 128. + j, 0., 65535.)), min(uint(clamp(f, 0., 1.99999) * 16384. + j), 32767u) << 17u | (uint(b.walk * 64. + j) & 255u) << 9u | uint(clamp(grow, 0., 1.) * 63. + (grow >= 1. ? 0. : j * .999)) << 3u | mode << 1u | uint(load));
}`;
// and a picture of each, where it stands by now
const DUST_VS = DUST_COMMON + `
uniform vec4 uRipple;     // a flash that runs through the crowd: radius, width, whiteness
uniform vec3 uCam;        // the point in the middle of the screen, and the zoom
uniform vec2 uView, uHome, uGuard, uShift; uniform float uDpr, uSize, uBox, uFade, uMark, uAge;
flat out vec3 vH; flat out vec4 vK;
void main() {
  Bug b = unpack(texelFetch(uS, ivec2(gl_VertexID % ${CROWD_W}, gl_VertexID / ${CROWD_W}), 0)); vec2 c = dir(b.ang), p = b.p + uShift + c * b.v * uAge; float scale = uFade * b.grow; uint k = uint(gl_VertexID) * 2654435769u; k = (k ^ (k >> 15u)) * 2246822519u; k ^= k >> 13u; // no two alike, and neighbours least of all
  vH = vec3(c, floor(mod((b.walk + b.v * uAge / (uSize * .13 + .35)) * 2., 8.))); float white = 0.; if (uRipple.z > 0.) { float e = (distance(p, uHome) - uRipple.x) / uRipple.y; white = exp(-e * e) * uRipple.z; }
  vK = vec4(white, float(b.load), float(k & 255u) / 255., step(1. - uMark, float((k >> 8u) & 1023u) / 1023.));
  // insects too small to show the marks of their strain still catch the light
  vec2 q = ((p - uCam.xy) * uCam.z) / uView * 2.; gl_Position = vec4(q.x * uGuard.x, -q.y * uGuard.y, 0., 1.); gl_PointSize = scale < .02 ? 0. : max(1., uBox * uSize * uCam.z * scale * uDpr);
}`;
const DUST_HEAD = `#version 300 es
precision mediump float;
flat in vec3 vH; flat in vec4 vK; out vec4 o; // heading and step of the walk; white, load, tone, mark
uniform sampler2D uTex; uniform float uPx, uGain, uHalo, uAlpha; uniform vec3 uGround;
vec2 turned() { vec2 d = gl_PointCoord - .5; return vec2(d.x * vH.x + d.y * vH.y, d.y * vH.x - d.x * vH.y); }
const vec3 INK = vec3(.090, .075, .102);
// a stroke with a waist, in pixels; no two are quite the same black, so a heap of them still looks like a heap of bugs
vec4 stroke(vec2 q, float s, float bend, float rim_) {
  float half_ = s * .56, waist = s * mix(.28, .30 - .10 * cos(q.x / half_ * 3.1), bend), d = length(vec2(max(abs(q.x) - half_, 0.), q.y)) - max(waist, .55), a = clamp(.5 - d, 0., 1.);
  vec3 c = mix(mix(INK, uGround, .13 * vK.z), vec3(1.), clamp(vK.x + vK.y * step(half_ * .35, q.x) + vK.w * step(q.x, -half_ * .3), 0., 1.)); vec4 o = vec4(c * a, a); float rim = clamp(1.5 - d, 0., 1.) * rim_ * (1. - a); return o + vec4(uGround * rim, rim);
}
`;
// a real silhouette, for bugs big enough to have legs
const DUST_SPRITE = DUST_HEAD + `uniform float uStroke; void main() {
  vec2 q = turned(); if (dot(q, q) > .24) discard;
  vec2 at = vec2((q.x + .5 + vH.z) * .125, q.y + .5); vec4 t = min(texture(uTex, at) * uGain, 1.); t.rgb = min(t.rgb, t.a);
  o = vec4(mix(t.rgb, vec3(t.a), clamp(vK.x, 0., 1.)), t.a);
  if (uStroke < .5 && o.a < .99) { float halo = clamp(texture(uTex, at, 2.6).a * uHalo, 0., 1.) * (1. - 2. * uStroke) * (1. - o.a); o += vec4(uGround * halo, halo); }
  float load = vK.y * clamp((.09 - length(q - vec2(.36, 0.))) * uPx, 0., 1.); o = mix(o, vec4(1.), load); if (uStroke > 0.) o = mix(o, stroke(q * uPx, uPx * .441, 1., .3), uStroke); o *= uAlpha;
}`;
// a stroke, for the rest
const DUST_SPECK = DUST_HEAD + `uniform float uBend; void main() { o = stroke(turned() * uPx, uPx * .5, uBend, uHalo); if (o.a < .02) discard; o *= uAlpha; }`;
// and a plain dash for the ones only a few pixels long, which is most of them
const DUST_TINY = DUST_HEAD + `void main() {
  vec2 q = turned(); float a = clamp((.42 - abs(q.x)) * uPx + .5, 0., 1.) * clamp((.21 - abs(q.y)) * uPx + .5, 0., 1.);
  o = vec4(mix(mix(INK, uGround, .13 * vK.z), vec3(1.), clamp(vK.x + (vK.y + vK.w) * step(.1, q.x), 0., 1.)) * a, a) * uAlpha;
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
    this.programs = [[DUST_VS, DUST_SPRITE], [DUST_VS, DUST_SPECK], [CROWD_VS, CROWD_FS], [DUST_VS, DUST_TINY]].map(q => this.compile(...q)); this.lamps = null; this.unlit = false; this.light ? this.light.forget() : this.light = new Light(gl);
  }
  compile(vs, fs) { const gl = this.gl, P = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); } gl.linkProgram(P); return { P, u: null }; }
  built(p) { return !this.par || this.gl.getProgramParameter(p.P, this.par.COMPLETION_STATUS_KHR); }
  names(p) {
    const gl = this.gl; if (!gl.getProgramParameter(p.P, gl.LINK_STATUS)) { console.warn('[Swarm to Scale]', gl.getAttachedShaders(p.P).map(s => gl.getShaderInfoLog(s)).join(' ').slice(0, 500), gl.getProgramInfoLog(p.P)); return false; }
    p.u = {}; for (let i = 0, n = gl.getProgramParameter(p.P, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p.P, i).name; p.u[name.replace('[0]', '')] = gl.getUniformLocation(p.P, name); } gl.useProgram(p.P); for (const [n, unit] of [['uTex', 0], ['uS', 1], ['uMums', 3], ['uS0', 5], ['uS1', 6]]) if (p.u[n]) gl.uniform1i(p.u[n], unit); return true;
  }
  // the shaders with the light in them are only built once the swarm has begun to turn solid
  lit(look) {
    if (!this.ok || !(look > 0.04) || this.unlit || this.dim || !this.light.able) return false; if (this.lamps && this.lamps[0].u) return true; if (!this.lamps) { this.lamps = [this.compile(DUST_VS, LIT_DUST()), this.compile(LIT_VS, LIT_FS())]; return false; }
    if (!this.lamps.every(p => this.built(p))) return false; if (!this.lamps.every(p => this.names(p))) { this.unlit = true; return false; } const gl = this.gl; this.few = gl.createVertexArray(); this.ink = gl.createBuffer(); gl.bindVertexArray(this.few); gl.bindBuffer(gl.ARRAY_BUFFER, this.ink); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(this.vao); return true;
  }
  // the shaders are built in the background; until then the field manages without
  ready() {
    if (this.ok) return true; const gl = this.gl; if (!gl || !this.programs || gl.isContextLost()) return false;
    if (this.par ? this.programs.some(p => !this.built(p)) : !this.waited) { this.waited = true; return false; }
    for (const p of this.programs) if (!this.names(p)) { this.programs = null; this.note(0); return false; }
    this.note(0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.timers = []; this.gpu = null; this.most = Math.min(CROWD_MOST, gl.getParameter(gl.MAX_TEXTURE_SIZE) * CROWD_W * 0.9); this.jit = 0;
    this.mums = this.texture(gl.RGBA32F, MUMS, 4); this.mumList = new Float32Array(MUMS * 16);
    const h = this.herd('?', 1); gl.bindFramebuffer(gl.FRAMEBUFFER, h.side[0].fb); const fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.drop('?'); if (!fine) { this.programs = null; return false; }
    return (this.ok = true);
  }
  texture(format, w, h) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }

  // ---- a herd is one kind of creature: two copies of everybody, one to read from and one to write to
  page(rows) { const gl = this.gl, t = this.texture(gl.RGBA32UI, CROWD_W, rows), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, fb, rows }; }
  free(s) { this.gl.deleteTexture(s.t); this.gl.deleteFramebuffer(s.fb); }
  drop(name) { const h = this.herds.get(name); if (h) { h.side.forEach(s => this.free(s)); this.herds.delete(name); } }
  herd(name, n) { let h = this.herds.get(name); if (!h) { const rows = Math.max(1, Math.ceil(n * 1.25 / CROWD_W)); let q = 7; for (const ch of name) q = (q * 31 + ch.charCodeAt(0)) >>> 0; this.herds.set(name, h = { side: [this.page(rows), this.page(rows)], now: 0, live: 0, out: 0, salt: q, waiting: [], owed: 0, due: Math.random() * 0.05, sx: 0, sy: 0 }); } return h; }
  empty() { if (this.gl) for (const n of [...this.herds.keys()]) this.drop(n); }
  // someone the page has been looking after joins the crowd where they stand
  adopt(name, b) { if (!this.ok) return false; const h = this.herds.get(name); if (!h || h.waiting.length > 60) return false; h.waiting.push(b); return true; }

  // how long something this size can go between thoughts, in seconds, before anyone could tell
  gap(px) { return px >= 14 ? 0 : px >= 7 ? 0.03 : px >= 3.5 ? 0.045 : 0.062; }

  // everybody whose turn it is thinks once. f.crowdOf(g) says where a kind lives; f.mothers() where the big ones are.
  step(f, groups, dt, real) {
    if (!this.ok) return; const gl = this.gl, p = this.programs[2], u = p.u; let ready = false; this.moved = 0; const seen = new Set(), time = this.time();
    // what everyone has to know, set out once and only if somebody asks
    const begin = () => {
      ready = true; gl.disable(gl.BLEND); gl.useProgram(p.P); this.rows = f.mothers(this.mumList); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.mums); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MUMS, 4, gl.RGBA, gl.FLOAT, this.mumList); this.jit = (this.jit + 0.754877666) % 1;
      gl.uniform1f(u.uJit, this.jit); gl.uniform1f(u.uT, f.t % 40000); gl.uniform2f(u.uHome, f.hx, f.hy); gl.uniform4fv(u.uRim, f.rim); gl.uniform4f(u.uForm, f.form ? f.form.shape : 0, f.form ? f.form.k : 0, Math.min(f.span * 0.8, 240), 0);
    };
    for (const g of groups) {
      if (g.odd) continue; const n = Math.min(Math.floor(g.dust), this.most); let h = this.herds.get(g.name); if (n < 1 && !h) continue; const found = !h; if (found) { if (!f.colony.room(g.name)) continue; h = this.herd(g.name, n); } seen.add(g.name); const shown = found || f.watched(g); if (!shown && h.count) { h.hidden = true; h.owed = 0; continue; } const back = h.hidden; h.hidden = false; h.owed += dt; h.due -= real; // nobody moves where nobody is looking
      if (h.due > 0 && h.count && !h.waiting.length && n >= h.live && n - h.live < 40) continue; if (!ready) begin(); const c = f.crowdOf(g, this.rows); if (c) h.c = c; if (!h.c) { if (!h.count) this.drop(g.name); continue; } h.due = this.gap(f.seen(g)) * (0.9 + 0.2 * Math.random()); const w = h.c;
      // too small a page for them all: carry everyone over to a bigger one with this very step
      let count = Math.max(n, h.live); const to = 1 - h.now, need = Math.ceil((count + h.waiting.length) / CROWD_W); if (need > h.side[to].rows) { this.free(h.side[to]); h.side[to] = this.page(Math.min(Math.ceil(this.most / CROWD_W) + 1, Math.ceil(Math.max(need, h.side[to].rows) * 1.4))); }
      if (h.waiting.length && n >= h.live) { const s = h.side[h.now]; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, s.t); for (const b of h.waiting) { const i = h.live, y = Math.floor(i / CROWD_W); if (y >= s.rows) break; gl.texSubImage2D(gl.TEXTURE_2D, 0, i % CROWD_W, y, 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, packBug(b.x - Math.cos(b.a) * b.v * h.owed - h.sx, b.y - Math.sin(b.a) * b.v * h.owed - h.sy, b.a, b.v, b.s)); h.live++; } g.dust = Math.max(g.dust, h.live); count = Math.max(count, h.live); } h.waiting.length = 0;
      const keep = Math.max(0, Math.min(count, n)); if (keep < count) { h.out = n < h.keep ? Math.min(h.out, 0.02) : h.out + h.owed; h.keep = n; if (h.out > 0.7) { count = h.live = keep; h.out = 0; h.keep = undefined; } } else { h.out = 0; h.keep = undefined; }
      if (!count) { h.count = 0; h.owed = 0; if (!g.dustTo) this.drop(g.name); continue; } const rows = Math.ceil(count / CROWD_W), from = h.side[h.now], into = h.side[to];
      gl.uniform1f(u.uDt, Math.min(0.12, h.owed)); h.owed = 0; gl.uniform2f(u.uShift, h.sx, h.sy); h.sx = h.sy = 0;
      gl.uniform1ui(u.uSalt, h.salt); gl.uniform1i(u.uCount, count); gl.uniform1i(u.uLive, h.live); gl.uniform1i(u.uKeep, keep); gl.uniform1i(u.uBirth, back || ((found || f.greet > 0) && !g.born && f.greet > 0) ? 0 : 1); gl.uniform1f(u.uN, count); gl.uniform1f(u.uSize, Math.max(f.speck, g.size)); gl.uniform1f(u.uPack, !g.army && g.size > 5 ? 1 : 0); gl.uniform1f(u.uFlow, g.flow ? 1 : 0); gl.uniform1f(u.uFile, f.file(g, count * 0.21)); gl.uniform1f(u.uCarry, w.carry); gl.uniform1f(u.uQuick, f.quick(g)); gl.uniform1f(u.uWide, 5 + Math.min(16, Math.sqrt(count) * 0.09)); gl.uniform4f(u.uLand, f.side ? f.span : REACH, REACH, g.army ? f.side ? 2 : 1 : 0, f.side ? f.surface() : 0);
      gl.uniform4fv(u.uRoom, w.room); gl.uniform4fv(u.uWall, w.wall); gl.uniform4fv(u.uFood, w.food); gl.uniform4fv(u.uWay, w.way); gl.uniform4fv(u.uWayK, w.wayK); gl.uniform2fv(u.uMum, w.mum); gl.uniform4fv(u.uUp, w.up); gl.uniform4fv(u.uUpWay, w.upWay); gl.uniform1i(u.uRow, w.row); gl.uniform1i(u.uSides, w.sides); gl.uniform4fv(u.uUpWall, w.upWall); if (w.sides) { gl.uniform4fv(u.uSide, w.side); gl.uniform4fv(u.uSideK, w.sideK); } gl.uniform4fv(u.uTrail, w.trail); gl.uniform4fv(u.uTrailK, w.trailK);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb); gl.viewport(0, 0, CROWD_W, rows); gl.drawArrays(gl.TRIANGLES, 0, 3); h.now = to; h.live = count; h.count = count; g.born = true; this.moved += count;
      // once, make sure the card really did it: if not, the page looks after the swarm by itself
      if (!this.proven && (h.steps = keep ? (h.steps || 0) + 1 : 0) > 9) { this.proven = true; const U = new Uint32Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, U); if (!(readBug(U, 0).grow > 0)) { console.warn('[Swarm to Scale] the graphics card cannot move the crowd'); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.empty(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.ok = false; this.programs = null; if (time) gl.endQuery(this.clock.TIME_ELAPSED_EXT); return; } }
    }
    for (const name of [...this.herds.keys()]) if (!seen.has(name)) this.drop(name); if (ready) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND); } if (time) this.timing = time;
  }
  // how long the card really takes over a frame, where the browser will say
  time() {
    const gl = this.gl, c = this.clock; if (!c) return null; while (this.timers.length && gl.getQueryParameter(this.timers[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.timers.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!gl.getParameter(c.GPU_DISJOINT_EXT) && ms < 500) this.gpu = this.gpu === null ? ms : this.gpu * 0.95 + ms * 0.05; }
    if (this.timers.length > 4 || (this.tock = (this.tock || 0) + 1) % 3) return null; const q = gl.createQuery(); gl.beginQuery(c.TIME_ELAPSED_EXT, q); return q;
  }

  // eight steps of a walk, in one picture. A finer one is made when you look closely.
  kind(name, fine) {
    const key = fine ? name + '+' : name; let k = this.kinds.get(key); if (k) return k; if (this.made >= 2) return null; this.made++; if (this.kinds.size > 90) { for (const q of this.kinds.values()) this.gl.deleteTexture(q.tex); this.kinds.clear(); }
    const gl = this.gl, px = fine ? 384 : 96, c = document.createElement('canvas'); c.width = px * 8; c.height = px; const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { x.save(); x.beginPath(); x.rect(px * i, 0, px, px); x.clip(); x.setTransform(px / 1.7, 0, 0, px / 1.7, px * (i + 0.5), px / 2); drawBug(x, name, i / 8 * TAU, INK, PALE, fine ? 110 : 24); x.restore(); }
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    k = { tex }; this.kinds.set(key, k); return k;
  }

  // what the light needs to know about one kind: its shape, how far along it is, and how carefully to draw it
  lamp(f, u, s, skin, look, px, box, far = 0) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, s.a); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, s.b); gl.uniform1f(u.uLook, this.light.lookOf(skin, look, s)); gl.uniform1i(u.uTaps, f.budget < 50000 ? (px > 60 ? 5 : 1) : px > 200 ? 14 : px > 60 ? 7 : px > 40 ? 3 : 1); gl.uniform1f(u.uGain, 1 + clamp((26 - px) / 24, 0, 0.6)); gl.uniform1f(u.uHalo, clamp((px / f.dpr - 6) / 5, 0, 1)); gl.uniform3fv(u.uGround, f.groundRGB()); gl.uniform3fv(u.uFloor, f.floorRGB(far)); if (box) gl.uniform1f(u.uBoxOf, box);
  }

  draw(f, groups, few, look) {
    const gl = this.gl, W = f.cv.width, H = f.cv.height, z = f.cam.z; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.made = 0;
    // points vanish when their middle leaves the view, so the view is made a little larger than the canvas
    const guard = Math.min(520, Math.floor(this.max / 2)); gl.viewport(-guard, -guard, W + guard * 2, H + guard * 2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.drawn = 0;
    const list = groups.filter(g => { const h = this.herds.get(g.name); return h && h.count && !h.hidden; }).sort((a, b) => a.size - b.size), wave = f.wave, solid = this.lit(look); let last = null; gl.bindVertexArray(this.vao);
    for (const g of list) {
      const h = this.herds.get(g.name), size = f.seen(g), fade = 1 - clamp((size - 210) / 90, 0, 1); if (fade <= 0) continue;
      // As a bug, as a dark stroke, or as a dash: one runs into the other with size, so that two kinds of nearly the same size look alike, and nothing snaps while you zoom.
      const px = size * f.dpr, now = f.clock || 0, far = g.army ? f.span : Math.hypot(h.c.room[0], h.c.room[1]), bug = ease((px - 8.4) / 2.6), s = solid && px >= 9 && px * 2.2 < this.max ? this.light.shape(g.skin, px) : null, k = s || (bug > 0.12 ? this.kind(g.skin, px > 72) || this.kind(g.skin) || this.kinds.get(g.skin) || this.kinds.get(g.name) : null), way = s ? 'lit' : k, plain = px < 4.2 ? 3 : 1;
      if (h.drawn !== way) { h.was = h.drawn && way && way !== 'lit' ? h.drawn.tex && h.drawn : way === 'lit' && h.drawn && h.drawn.tex ? h.drawn : null; h.fresh = !h.was; h.drawn = way; h.turned = now; } const a = ease((now - h.turned) / 0.3); if (a >= 1 || (h.was && !gl.isTexture(h.was.tex))) h.was = null;
      // what to draw it with, how far that has faded in, and how much of a stroke there still is in it
      const passes = !k ? [[plain, 1]] : h.was ? [[h.was, 1, 1 - bug], [way, a, 1 - bug]] : s ? a < 1 ? [[plain, 1], [way, a]] : [[way, 1]] : [[k, 1, 1 - bug * (h.fresh ? a : 1)]];
      // from further off, fewer of the smallest are needed to look as many
      const shown = z < f.scale ? Math.ceil(h.count * (1 - clamp((size / (g.size * z) - 1) * 3, 0, 1) * (1 - Math.pow(z / f.scale, 0.76)))) : h.count; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, h.side[h.now].t);
      for (const [as, alpha, stroke = 0] of passes) {
        if (alpha <= 0) continue; const lit = as === 'lit', tex = as.tex, p = lit ? this.lamps[0] : this.programs[tex ? 0 : as], u = p.u, box = lit ? px > 30 ? 2.05 : 1.9 : tex ? 1.7 : as === 3 ? 1.3 : 1.5;
        if (last !== p) { last = p; gl.useProgram(p.P); gl.uniform2f(u.uView, f.w, f.h); gl.uniform2f(u.uHome, f.hx, f.hy); gl.uniform3f(u.uCam, f.cam.x, f.cam.y, z); gl.uniform2f(u.uGuard, W / (W + guard * 2), H / (H + guard * 2)); gl.uniform1f(u.uDpr, f.dpr); gl.uniform4f(u.uRipple, wave ? wave.r : -999, wave ? wave.w : 1, wave ? wave.white : 0, 0); if (!lit) gl.uniform3fv(u.uGround, f.floorRGB()); }
        gl.uniform1f(u.uAlpha, alpha); gl.uniform1f(u.uAge, h.owed); gl.uniform2f(u.uShift, h.sx, h.sy); gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uSize, size / z); gl.uniform1f(u.uBox, box); gl.uniform1f(u.uPx, (lit ? 1 : box) * px); gl.uniform1f(u.uMark, /~lantern/.test(g.skin) ? 0.3 : /~(?!guard|lv)/.test(g.skin) ? 0.08 : 0);
        if (lit) this.lamp(f, u, s, g.skin, look, px, box, far); else { if (f.wipe) gl.uniform3fv(u.uGround, f.floorRGB(far)); if (as === 1) gl.uniform1f(u.uBend, ease((px - 4) / 3)); if (tex) { gl.uniform1f(u.uStroke, stroke); gl.uniform1f(u.uGain, 1 + clamp((20 - px) / 24, 0, 0.5)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); } if (as !== 3) gl.uniform1f(u.uHalo, tex ? 2.6 * clamp((size - 6) / 5, 0, 1) : 0.6 * clamp((box * px - 3.5) / 5, 0, 1)); }
        gl.drawArrays(gl.POINTS, 0, shown); this.drawn += shown;
      }
    }
    if (few.length) { // those who can be told apart, on top of the crowd
      const p = this.lamps[1], u = p.u; gl.useProgram(p.P); gl.bindVertexArray(this.few); gl.bindBuffer(gl.ARRAY_BUFFER, this.ink); gl.viewport(0, 0, W, H); gl.uniform2f(u.uView, W, H);
      for (const { g, list, s, near } of few) { let d = this.pack || (this.pack = new Float32Array(8 * 256)), n = 0; const size = g.size * z, far = size * 1.2; if (d.length < list.length * 8) d = this.pack = new Float32Array(list.length * 16); for (const b of list) { const sx = (b.x - f.cam.x) * z + f.w / 2, sy = (b.y - f.cam.y) * z + f.h / 2; if (sx < -far || sy < -far || sx > f.w + far || sy > f.h + far) continue; d.set([sx * f.dpr, sy * f.dpr, size * f.dpr * Math.max(0.01, b.s), b.a, Math.floor(b.walk * 2) & 7, b.white > 0 ? 1 : 0, near, 0], n++ * 8); } if (!n) continue; this.lamp(f, u, s, g.skin, look, size * f.dpr, 0); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 8), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      gl.bindVertexArray(this.vao);
    }
    if (this.timing) { gl.endQuery(this.clock.TIME_ELAPSED_EXT); this.timers.push(this.timing); this.timing = null; }
  }
}
const MUMS = 192;
// the same packing as in the shader, for the few that cross over
function packBug(x, y, a, v, grow) { const F = new Float32Array([x, y]), U = new Uint32Array(4); U.set(new Uint32Array(F.buffer)); U[2] = ((Math.floor(((a % TAU) + TAU) % TAU * 65536 / TAU) & 65535) << 16 | Math.min(65535, Math.round(v * 128))) >>> 0; U[3] = Math.round(clamp(grow, 0, 1) * 63) << 3; return U; }
function readBug(U, i) { const F = new Float32Array(U.buffer, U.byteOffset, U.length); return { x: F[i], y: F[i + 1], a: (U[i + 2] >>> 16) * TAU / 65536, v: (U[i + 2] & 65535) / 128, f: (U[i + 3] >>> 17) / 16384, grow: ((U[i + 3] >>> 3) & 63) / 63 }; }
