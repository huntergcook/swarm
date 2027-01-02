// What you see. Everything is flat: one colour of ground, black and white for whoever lives in it. The ground is worked out for
// every pixel from the map of what has been dug and the fields of what is in it, so its edges are sharp at any size; the insects
// are drawn from their numbers (bug.js) once for each kind and way of stepping, and then thrown on the screen all at once.
import { N, SPAN, HALF, CELL } from './ground.js';
import { M, WIDE } from './nest.js';
import { able } from './life.js';
import { FOOD, SOIL, YOUNG, DEAD } from './ants.js';
import { drawBug, REACH } from './bug.js';
import { Pen } from './pen.js';
import { TAU, clamp, mix, hash, ease } from './util.js';

export const LONG = 14.5, INK = [0.09, 0.075, 0.102], STEPS_ = 8, KINDS_ = 16; // how long an ordinary one is, in the same units as the ground
export const HUES = ['#f2b632', '#6180de', '#ec705c', '#3cb89f', '#a9bd34', '#ae86e0', '#f08a3a', '#4bb0e0', '#e77fae'];
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\n';
const GROUND_V = HEAD + 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
const GROUND_F = HEAD + `
uniform vec2 res,cam,rot;uniform float z,time,far,dpr,pulse;uniform vec3 hue,ink;uniform sampler2D open,fa,fb;uniform vec4 ring;out vec4 o;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
vec4 soft(sampler2D t,vec2 uv,float n){uv=uv*n-.5;vec2 i=floor(uv),f=uv-i,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3;vec2 p=(i-.5+w1/a)/n,q=(i+1.5+w3/b)/n;return (texture(t,vec2(p.x,p.y))*a.x+texture(t,vec2(q.x,p.y))*b.x)*a.y+(texture(t,vec2(p.x,q.y))*a.x+texture(t,vec2(q.x,q.y))*b.x)*b.y;}
void main(){
  vec2 s=(gl_FragCoord.xy-res*.5)*vec2(1,-1)/z+cam,w=vec2(dot(s,rot),dot(s,vec2(-rot.y,rot.x))),uv=w/${SPAN}.+.5;float R=length(w)/${HALF}.,px=1./(32.*z)*.9;
  vec2 cu=clamp(uv,.001,.999);vec4 A=soft(fa,cu,${N}.),B=soft(fb,cu,${N}.);float wet=A.r*2.,warm=A.g*2.,rot_=A.b*2.,light=B.r*2.,moss=B.g,hard=B.a,off=smoothstep(.93,1.02,R);hard=mix(hard,ns(w*.002+9.),off);wet*=1.-off;
  float n1=ns(w*.11),n2=ns(w*.31),grain=ns(w*.045);
  // the ground: harder is a little lighter, in steps, as if it had been laid down in sheets
  float st=hard*7.+grain*.35,lay=(floor(st)+smoothstep(.42,.58,fract(st)))/7.;vec3 c=hue*(.93+.12*lay);
  float near=smoothstep(.45,1.6,z/dpr);c*=1.-.07*near*smoothstep(.77,.8,ns(w*vec2(.24,.3)+n2*.6));
  #define FLAT(v,n) ((floor((v)*(n)+(ns(w*.016)-.5)*.5)+smoothstep(.5-.5*sf,.5+.5*sf,fract((v)*(n)+(ns(w*.016)-.5)*.5)))/(n))
  float sf=clamp(.02/z*dpr+.06,.06,.9);wet=max(0.,wet);float wetS=clamp(FLAT(min(wet,.5),9.),0.,1.),warmS=clamp(FLAT(warm,3.5),0.,2.),lightS=clamp(FLAT(light,4.),0.,2.);
  c=mix(c,c*c*.9+.02,.34*clamp(rot_,0.,1.)*smoothstep(.34,.62,n1*.6+n2*.4));
  c=mix(c,vec3(1.,.985,.93),.36*(1.-exp(-warmS*.9)));c=mix(c,vec3(1),.34*clamp(lightS,0.,1.));
  c=mix(c,c*vec3(.6,.74,.52),.62*moss*smoothstep(.25,.6,n2*.6+n1*.5));
  c*=mix(vec3(1),vec3(.8,.84,.92),clamp(wetS*2.,0.,1.));
  float pw=max(fwidth(wet),.002),pool=smoothstep(.46-pw,.46+pw,wet);vec3 water=hue*vec3(.5,.56,.7);float wv=sin(w.x*.07+sin(w.y*.05+time*.5)*1.7+time*.35)+sin(w.y*.083-time*.43+sin(w.x*.04)*1.4);water*=1.+.2*smoothstep(1.38,1.46,wv)*max(near,.5);
  // what has been dug
  float e=texture(open,cu).r*(1.-step(1.,R));e+=(n1*.62+n2*.38-.5)*.2*(1.-smoothstep(.3,.5,abs(e-.5)));float in_=smoothstep(.5-px,.5+px,e),deep=smoothstep(.5,.86,e);
  vec3 soil=mix(c,water,pool),floor_=soil*mix(.66,.8,deep);floor_=mix(floor_,soil*.86,.25*near*step(.62,n2));
  float rim=smoothstep(.5-.1-px,.5-.02,e)*(1.-in_);soil*=1.-.13*rim;
  c=mix(soil,floor_,in_);c*=1.-.28*(smoothstep(.5-px*1.6,.5,e)-smoothstep(.5,.5+px*1.6+.016,e));
  // seen from so far away that the nest is somebody: the ground is its body, and what was dug in it is its markings
  float skin=far,small=smoothstep(.06,.03,z/dpr),mk=mix(smoothstep(.5-px,.5+px,texture(open,cu).r),clamp(texture(open,cu).r*2.6-.12,0.,1.),small);vec3 body=mix(ink,mix(hue,vec3(1),.6+.4*pulse),mk);c=mix(c,body,skin);
  float cut=far>0.?mix(1.,smoothstep(1.,.99,R),smoothstep(0.,.3,far)):1.;
  if(ring.w>0.){float d=abs(length(w-ring.xy)-ring.z);c=mix(c,vec3(1),ring.w*smoothstep(3./z*dpr,1.2/z*dpr,d));}
  o=vec4(c*cut,cut);
}`;
const VALLEY_F = HEAD + `
uniform vec2 res,cam,rot,mid;uniform float z,dpr,show;uniform vec3 hue;out vec4 o;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
void main(){vec2 s=(gl_FragCoord.xy-res*.5)*vec2(1,-1)/z+cam,w=vec2(dot(s,rot),dot(s,vec2(-rot.y,rot.x)))+mid;float h=ns(w*.00009+3.)*.62+ns(w*.00023+7.)*.28+ns(w*.0009)*.1,st=h*8.,f=fract(st),e=clamp(fwidth(st)*.8,.001,.5);float lay=(floor(st)+smoothstep(.5-e,.5+e,f))/8.;vec3 c=hue*(.84+.26*lay);float pool=smoothstep(.335+.004,.335-.004,h);c=mix(c,hue*vec3(.5,.56,.7),pool);o=vec4(c*show,show);}`;
const SPRITE_V = HEAD + `
layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec2 res,cam,rot;uniform float z,reach;out vec3 uv;out float tone,fade;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;uv=vec3(q*.5+.5,b.x);tone=b.y;fade=b.z;float c=cos(a.z),s=sin(a.z);vec2 p=q*a.w*reach*vec2(1.,b.w);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+a.xy;p=vec2(p.x*rot.x-p.y*rot.y,p.x*rot.y+p.y*rot.x)-cam;gl_Position=vec4(p*z/(res*.5)*vec2(1,-1),0,1);}`;
const SPRITE_F = HEAD + `
in vec3 uv;in float tone,fade;uniform sampler2DArray art;uniform vec3 hue,ink;uniform float crisp;out vec4 o;
void main(){vec4 t=texture(art,uv);if(crisp>1.5){float w=max(fwidth(t.a),.004)*.8,a=smoothstep(.5-w,.5+w,t.a),q=t.r/max(t.a,.01),v=max(fwidth(q),.004)*.8;t=vec4(a*smoothstep(.5-v,.5+v,q),0.,0.,a);}if(t.a<.01)discard;float k=mix(1.,smoothstep(.12,.62,t.a)/max(t.a,.001),crisp>1.5?0.:crisp);t*=k;float dark=max(0.,t.a-t.r-t.g);vec3 i=tone<0.?mix(ink,hue*.45,-tone):mix(ink,mix(hue,vec3(1),.72+.28*step(1.,tone)),min(tone,1.));o=vec4(i*dark+vec3(1)*t.r+hue*.72*t.g,t.a)*fade;}`;

// the things lying about: white where the red is, a shade of the ground where the green is
const W = '#f00', T = '#0f0', K = '#000';
const THINGS = {
  grain: p => { const { x } = p; x.fillStyle = K; p.poly(-0.44, -0.1, -0.1, -0.44, 0.36, -0.28, 0.44, 0.16, 0.06, 0.45, -0.34, 0.3); x.fillStyle = W; p.poly(-0.32, -0.07, -0.07, -0.31, 0.26, -0.2, 0.32, 0.12, 0.04, 0.33, -0.25, 0.22); },
  cap: p => { const { x } = p; x.fillStyle = K; p.egg(0, 0, 0.47); x.fillStyle = W; p.egg(0, 0, 0.38); x.strokeStyle = K; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; p.line(0.03, Math.cos(a) * 0.14, Math.sin(a) * 0.14, Math.cos(a) * 0.31, Math.sin(a) * 0.31); } x.fillStyle = K; p.egg(0, 0, 0.07); },
  capS: p => { const { x } = p; x.fillStyle = K; p.egg(0, 0, 0.45); x.fillStyle = W; p.egg(-0.02, -0.02, 0.33); },
  moss: p => { p.x.strokeStyle = p.x.fillStyle = K; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.34, l = 0.34 + 0.13 * hash(i, 4); p.whip(0, 0.2, Math.cos(a) * l * 0.5, 0.2 + Math.sin(a) * l * 0.7, Math.cos(a) * l * 1.1, 0.2 + Math.sin(a) * l * 1.3, 0.07, 0.02, 5); } },
  shard: p => { const { x } = p; x.fillStyle = K; p.poly(-0.46, 0.06, -0.12, -0.3, 0.46, -0.12, 0.3, 0.26, -0.2, 0.34); x.fillStyle = W; p.poly(-0.3, 0.05, -0.08, -0.18, 0.3, -0.07, -0.02, 0.06); },
  egg: p => { const { x } = p; x.fillStyle = K; p.egg(0, 0, 0.45, 0.33); x.fillStyle = W; p.egg(0, 0, 0.36, 0.25); },
  grub: p => { const { x } = p; x.fillStyle = K; for (let i = 0; i < 5; i++) p.egg(-0.24 + i * 0.12, 0.1 - 0.2 * Math.sin((i / 4) * Math.PI), 0.2); x.fillStyle = W; for (let i = 0; i < 5; i++) p.egg(-0.24 + i * 0.12, 0.1 - 0.2 * Math.sin((i / 4) * Math.PI), 0.13 - 0.008 * i); },
  clod: p => { const { x } = p; x.fillStyle = K; p.egg(0, 0, 0.42, 0.38); x.fillStyle = T; p.egg(0, 0, 0.31, 0.27); },
  bone: p => { const { x } = p; for (const [c, g] of [[K, 0.09], [W, 0]]) { x.fillStyle = c; p.limb([-0.3, 0.03, 0.1 + g], [0.3, -0.03, 0.1 + g]); for (const s of [-1, 1]) for (const t of [-1, 1]) p.egg(0.33 * s, -0.03 * s + 0.07 * t, 0.075 + g / 2); } },
  drop: p => { const { x } = p; x.fillStyle = K; p.egg(0, 0, 0.44); x.fillStyle = W; p.egg(0, 0, 0.35); x.fillStyle = K; p.egg(0.06, 0.06, 0.2); x.fillStyle = W; p.egg(-0.08, -0.08, 0.08); },
  ring: p => { p.x.strokeStyle = W; p.ring(0, 0, 0.42, 0.06); },
  spark: p => { p.x.fillStyle = W; p.egg(0, 0, 0.3); },
}, TH = Object.fromEntries(Object.keys(THINGS).map((k, i) => [k, i]));
// larger things, each a little different: the ends of roots, and stones
const BIG = [...[0, 1, 2, 3].map(v => p => { const { x } = p, H = (i, k) => hash(v * 40 + i, k), arms = []; for (let i = 0; i < 6; i++) { let a = (i / 6) * TAU + H(i, 2) * 0.7, X = 0, Y = 0, n = 9, l = 0.3 + 0.17 * H(i, 5), q = [[0, 0, 0.1]]; const bend = (H(i, 7) - 0.5) * 0.42, side = []; for (let k = 1; k <= n; k++) { a += bend * 0.5 + Math.sin(k * 1.3 + H(i, 8) * 6) * 0.16; X += (Math.cos(a) * l) / n; Y += (Math.sin(a) * l) / n; q.push([X, Y, 0.1 * (1 - k / n) ** 0.8 + 0.008]); if (k > 2 && k < 8 && k % 2) side.push([X, Y, a + (k % 4 === 1 ? 1 : -1) * (0.7 + 0.4 * H(i * 9 + k, 3)), (1 - k / n) * 0.2 + 0.05]); } arms.push(q); for (const [sx, sy, sa, sl] of side) { const r = [[sx, sy, 0.034]]; let b = sa, u = sx, w = sy; for (let k = 1; k <= 4; k++) { b += (H(i * 7 + k, 6) - 0.5) * 0.7; u += (Math.cos(b) * sl) / 4; w += (Math.sin(b) * sl) / 4; r.push([u, w, 0.034 * (1 - k / 4) + 0.006]); } arms.push(r); } } for (const [c, g] of [[K, 0.028], [W, 0]]) { x.fillStyle = c; for (const q of arms) p.limb(...q.map(([a, b, w]) => [a, b, w + g])); p.egg(0, 0, 0.088 + g / 2); } x.fillStyle = K; p.egg(0, 0, 0.045); x.fillStyle = W; p.egg(-0.008, -0.008, 0.024); }),
  ...[0, 1, 2, 3].map(v => p => { const { x } = p, n = 8, at = (k, r) => { const a = ((k % n) / n) * TAU; return [Math.cos(a) * r * (0.84 + 0.2 * hash(v * 20 + (k % n), 3)), Math.sin(a) * r * (0.84 + 0.2 * hash(v * 20 + (k % n), 3))]; }, blob = r => { x.beginPath(); for (let k = 0; k <= n; k++) { const [ax, ay] = at(k, r), [bx, by] = at(k + 1, r), u = 0.3; k ? x.lineTo(ax + (at(k - 1 + n, r)[0] - ax) * u, ay + (at(k - 1 + n, r)[1] - ay) * u) : x.moveTo(ax + (bx - ax) * u, ay + (by - ay) * u); if (k) x.quadraticCurveTo(ax, ay, ax + (bx - ax) * u, ay + (by - ay) * u); } x.fill(); }; x.fillStyle = K; x.globalAlpha = 0.4; blob(0.475); x.globalAlpha = 1; x.fillStyle = T; blob(0.458); x.globalAlpha = 0.16; x.fillStyle = W; x.save(); x.translate(-0.03, -0.04); blob(0.36); x.restore(); x.globalAlpha = 0.22; x.strokeStyle = K; for (const k of [1, 4, 6]) { const [a, b] = at(k, 0.44), [c, d] = at(k, 0.3); p.line(0.014, a, b, c - 0.03, d - 0.04); } x.globalAlpha = 1; })];

export class View {
  constructor(canvas) {
    this.canvas = canvas; const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: /[?&]test/.test(location.search) })); if (!gl) throw new Error('webgl2'); this.hue = rgb(HUES[0]); this.boot();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.boot(); if (this.colony) this.of(this.colony); });
  }
  boot() {
    const gl = this.gl, prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const q = gl.getActiveUniform(p, i).name; u[q] = gl.getUniformLocation(p, q); } return { p, u }; };
    this.ground = prog(GROUND_V, GROUND_F); this.out = prog(GROUND_V, VALLEY_F); this.sprite = prog(SPRITE_V, SPRITE_F); this.none = gl.createVertexArray();
    const flat = (n, fmt, mips = 1) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texStorage2D(gl.TEXTURE_2D, mips, fmt, n, n); return t; };
    this.tOpen = flat(M, gl.R8, 7); this.tA = flat(N, gl.RGBA8); this.tB = flat(N, gl.RGBA8); this.bOpen = new Uint8Array(M * M); this.bA = new Uint8Array(N * N * 4); this.bB = new Uint8Array(N * N * 4); this.fresh = true;
    const stack = this.stack = (px, n) => { const t = gl.createTexture(), m = Math.floor(Math.log2(px)) + 1; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, m, gl.RGBA8, px, px, n); return { t, px, n, dirty: true }; };
    this.levels = [stack(32, KINDS_ * STEPS_), stack(128, KINDS_ * STEPS_)]; this.large = stack(384, 4 * STEPS_); this.slots = [null, null, null, null]; this.bodies = null; this.bodyAt = []; this.things = stack(64, Object.keys(THINGS).length); this.big = stack(256, BIG.length); this.baked = []; this.todo = [];
    this.buf = gl.createBuffer(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); this.room = 0; for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    const c = (this.pad = document.createElement('canvas')); this.ctx = c.getContext('2d', { willReadFrequently: true }); Object.values(THINGS).forEach((f, i) => this.etch(this.things, i, x => f(new Pen(x, K, W, 0, 64)), 1)); BIG.forEach((f, i) => this.etch(this.big, i, x => f(new Pen(x, K, W, 0, 256)), 1)); this.data = new Float32Array(8 * 20000); this.deco = []; this.decoAt = -9;
  }
  // one drawing into one layer. span: how wide the picture is, where what is in it is 1 long
  etch(s, layer, draw, span) { const gl = this.gl, { pad, ctx } = this; if (pad.width !== s.px) pad.width = pad.height = s.px; else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, s.px, s.px); } ctx.save(); ctx.translate(s.px / 2, s.px / 2); ctx.scale(s.px / span, s.px / span); draw(ctx); ctx.restore(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, s.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, s.px, s.px, 1, gl.RGBA, gl.UNSIGNED_BYTE, pad); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); s.dirty = true; }
  mips(s) { if (!s.dirty) return; s.dirty = false; const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, s.t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  of(colony) { this.colony = colony; this.hue = rgb(colony.hue || HUES[colony.seed % HUES.length]); this.fresh = true; this.deco = []; this.decoAt = -9; this.ease = null; this.baked = []; this.bodyAt = []; this.slots.fill(null); this.kinds(true); }
  // each kind, as it is by now. A body that has changed a little is drawn again, one step of its walk at a time
  kinds(now) {
    const far = (a, b) => Math.sqrt(Object.keys(a).reduce((s, k) => s + (a[k] - b[k]) ** 2, 0)); for (const k of this.colony.kinds) { const b = this.baked[k.slot]; if (k.gone || (b && b.id === k.id && far(b.g, k.g) < 0.07)) continue; this.baked[k.slot] = { id: k.id, g: { ...k.g } }; this.todo = this.todo.filter(t => t[0] !== k.slot); for (let s = 0; s < STEPS_; s++) this.todo.push([k.slot, s]); for (let q = 0; q < 4; q++) if (this.slots[q] === k.id) this.slots[q] = null; }
    const t = performance.now(); while (this.todo.length && (now || performance.now() - t < 3)) { const [slot, s] = this.todo.shift(), k = this.baked[slot]; for (const L of this.levels) this.etch(L, slot * STEPS_ + s, x => drawBug(x, k, (s / STEPS_) * TAU, L.px / (REACH * 2), { ink: K, pale: W }), REACH * 2); }
  }
  close(kind, queen) { const key = queen ? 'q' + kind.id : kind.id; let q = this.slots.indexOf(key); if (q < 0) { q = (this.next = ((this.next ?? -1) + 1) % 4); this.slots[q] = key; const k = this.baked[kind.slot] || kind; for (let s = 0; s < STEPS_; s++) this.etch(this.large, q * STEPS_ + s, x => drawBug(x, k, (s / STEPS_) * TAU, 300, { ink: K, pale: W, queen: queen ? 1 : 0 }), REACH * 2); } return q; }

  // the ones as large as a nest
  body(kind, fat) { if (!this.bodies) this.bodies = this.stack(320, 9 * STEPS_); let q = this.bodyAt.indexOf(kind.id); if (q < 0) { q = this.bodyAt.length < 9 ? this.bodyAt.length : 8; this.bodyAt[q] = kind.id; for (let s = 0; s < STEPS_; s++) this.etch(this.bodies, q * STEPS_ + s, x => drawBug(x, kind, (s / STEPS_) * TAU, 200, { ink: K, pale: W, queen: fat, plain: fat > 0 }), REACH * 2); } return q; }
  valley(cam, z, mid, a, show) { const gl = this.gl, V = this.out; gl.useProgram(V.p); gl.bindVertexArray(this.none); gl.uniform2f(V.u.res, this.canvas.width, this.canvas.height); gl.uniform2f(V.u.cam, cam.x, cam.y); gl.uniform2f(V.u.rot, Math.cos(a), Math.sin(a)); gl.uniform2f(V.u.mid, ...mid); gl.uniform1f(V.u.z, z); gl.uniform1f(V.u.show, show); gl.uniform3f(V.u.hue, ...this.hue); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  // ---- the ground, as it is now
  upload(dt) {
    const gl = this.gl, c = this.colony, g = c.ground, n = c.nest, [a0, b0, a1, b1] = n.changed; if (this.fresh) n.changed = [0, 0, M, M]; if (this.fresh || a1 > a0) { const [x0, y0, x1, y1] = n.changed; for (let b = y0; b < y1; b++) for (let a = x0; a < x1; a++) this.bOpen[b * M + a] = n.open[b * M + a] * 255; gl.bindTexture(gl.TEXTURE_2D, this.tOpen); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, M); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RED, gl.UNSIGNED_BYTE, this.bOpen, y0 * M + x0); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.generateMipmap(gl.TEXTURE_2D); n.changed = [M, M, 0, 0]; }
    // what is in it shifts a little at a time, so nothing ever jumps
    this.due = (this.due || 0) - dt; if (this.due > 0 && !this.fresh) return; this.due = 0.12; if (!this.ease) { this.ease = { wet: g.wet.slice(), warm: g.warm.slice(), rot: g.rot.slice(), light: g.light.slice(), moss: g.moss.slice() }; } const E = this.ease, A = this.bA, B = this.bB, k = this.fresh ? 1 : 0.16, q = (a, b) => a + (b - a) * k; for (let i = 0, j = 0; i < N * N; i++, j += 4) { A[j] = clamp((E.wet[i] = q(E.wet[i], g.wet[i])) * 127.5, 0, 255); A[j + 1] = clamp((E.warm[i] = q(E.warm[i], g.warm[i])) * 127.5, 0, 255); A[j + 2] = clamp((E.rot[i] = q(E.rot[i], g.rot[i])) * 127.5, 0, 255); B[j] = clamp((E.light[i] = q(E.light[i], g.light[i])) * 127.5, 0, 255); B[j + 1] = (E.moss[i] = q(E.moss[i], g.moss[i])) * 255; B[j + 3] = g.hard[i] * 255; } for (const [t, d] of [[this.tA, A], [this.tB, B]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, d); } this.fresh = false;
  }
  put(l, x, y, a, size, layer, tone = 0, fade = 1, flat = 1) { l.push(x, y, a, size, layer, tone, fade, flat); }
  // everything that lies still: worked out every second or so, and it only changes where something has been taken or has grown
  lying() {
    const c = this.colony, g = c.ground, l = [], put = this.put, H = (i, k) => hash(i % 9973, k); for (let i = 0; i < N * N; i++) { const s = g.sweet[i], f = g.cap[i], m = g.moss[i], e = g.metal[i], r = g.rot[i]; if (s < 0.03 && f < 0.08 && m < 0.12 && e < 0.12 && r < 0.3) continue; const [X, Y] = g.place(i); const at = (k, r_ = 0.95) => [X + (H(i, k) - 0.5) * CELL * r_, Y + (H(i, k + 1) - 0.5) * CELL * r_];
      if (e > 0.12) { const n = Math.min(3, Math.ceil(e * 2.2)); for (let k = 0; k < n; k++) { const [x, y] = at(k * 3 + 40); put(l, x, y, H(i, k + 50) * TAU, 7 + 9 * H(i, k + 51), TH.shard); } } if (r > 0.3 && H(i, 60) < r * 0.3) { const [x, y] = at(61); put(l, x, y, H(i, 62) * TAU, 9 + 7 * H(i, 63), TH.bone); }
      if (m > 0.12) { const n = Math.ceil(m * 3); for (let k = 0; k < n; k++) { const [x, y] = at(k * 3 + 20); put(l, x, y, (H(i, k + 30) - 0.5) * 0.9, 9 + 8 * m * H(i, k + 31), TH.moss); } } if (s > 0.03) { const n = Math.min(7, Math.ceil(s * 5)); for (let k = 0; k < n; k++) { const [x, y] = at(k * 2 + 70, 1.1); put(l, x, y, H(i, k + 80) * TAU, (4.2 + 3.4 * H(i, k + 81)) * (k === n - 1 ? 0.5 + 0.5 * (s * 5 - n + 1) : 1), TH.grain); } }
      if (f > 0.08) { const n = Math.ceil(f * 3.2); for (let k = 0; k < n; k++) { const [x, y] = at(k * 2 + 90, 1.1), w = (5 + 9 * H(i, k + 98) ** 2) * (k === n - 1 ? 0.35 + 0.65 * (f * 3.2 - n + 1) : 1); put(l, x, y, H(i, k + 99) * TAU, w, w > 8 ? TH.cap : TH.capS); } } }
    this.deco = l; const b = (this.bigs = []); for (const s of g.stones) put(b, s.x, s.y, hash(s.s, 1) * TAU, s.r * 2.12, 4 + (s.s % 4)); for (const r of g.roots) put(b, r.x, r.y, hash(r.s, 1) * TAU, r.r * 5.4, r.s % 4);
    // young, and what is kept to eat, in heaps
    const y = (this.young = []); for (const r of c.rooms_()) { if (r.brood > 0.5) { const a = hash(r.s, 3) * TAU, d = r.id === c.nest.rooms[0].id ? r.r * 0.52 : r.r * 0.3, X = r.x + Math.cos(a) * d, Y = r.y + Math.sin(a) * d, n = Math.min(400, Math.ceil(r.brood)); for (let k = 0; k < n; k++) { const q = Math.sqrt(k + 0.4) * 5.4, t = k * 2.39996; if (c.nest.isOpen(X + Math.cos(t) * q, Y + Math.sin(t) * q) < 0.55) continue; const grub = hash(r.s + k, 9) < 0.45; put(y, X + Math.cos(t) * q, Y + Math.sin(t) * q, hash(r.s + k, 5) * TAU, grub ? 9 : 7.4, grub ? TH.grub : TH.egg); } } }
    const keep = [c.nest.rooms[0], ...c.rooms_().filter(r => r.keeps)], full = clamp(c.food / (c.pop * 9 + 90), 0, 1); for (const r of keep) { const a = hash(r.s, 11) * TAU, n = Math.round(full * r.r * 2.4); for (let k = 0; k < n; k++) { const t = a + (hash(r.s + k, 12) - 0.5) * 2.6 * (0.4 + 0.6 * full), e = c.nest.edge(r, t) * (0.95 - 0.34 * hash(r.s + k, 13) ** 1.6); put(y, r.x + Math.cos(t) * e, r.y + Math.sin(t) * e, hash(k, 14) * TAU, 4.4 + 3 * hash(k, 15), TH.grain); } }
  }

  draw(cam, ants, t, dt, o = {}) {
    const gl = this.gl, c = this.colony; if (this.lost || !c) return; const { canvas } = this, dpr = this.dpr, Wd = canvas.width, Hd = canvas.height, z = cam.z * dpr, turn_ = o.turn || 0, rot = [Math.cos(turn_), Math.sin(turn_)], far = o.far || 0; this.kinds(false); this.upload(dt); if (t - this.decoAt > 0.8 || t < this.decoAt) { this.decoAt = t; this.lying(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, Wd, Hd); gl.clearColor(this.hue[0] * 0.95, this.hue[1] * 0.95, this.hue[2] * 0.95, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (far > 0 && o.valley) o.valley.draw(this, cam, z, { ...o, far: ease(far * 2.5), turn: turn_, t });
    const G = this.ground; gl.useProgram(G.p); gl.bindVertexArray(this.none); gl.uniform2f(G.u.res, Wd, Hd); gl.uniform2f(G.u.cam, cam.x, cam.y); gl.uniform2f(G.u.rot, ...rot); gl.uniform1f(G.u.z, z); gl.uniform1f(G.u.time, t % 1000); gl.uniform1f(G.u.far, far); gl.uniform1f(G.u.dpr, dpr); gl.uniform1f(G.u.pulse, o.pulse || 0); gl.uniform3f(G.u.hue, ...this.hue); gl.uniform3f(G.u.ink, ...INK); const r = o.ring; gl.uniform4f(G.u.ring, ...(r || [0, 0, 0, 0])); [this.tOpen, this.tA, this.tB].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }); gl.uniform1i(G.u.open, 0); gl.uniform1i(G.u.fa, 1); gl.uniform1i(G.u.fb, 2); gl.activeTexture(gl.TEXTURE0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const show = 1 - ease((far - 0.15) / 0.5); if (show <= 0.01) { return; }
    const hw = Wd / 2 / z + 30, hh = Hd / 2 / z + 30, R = Math.hypot(hw, hh), seen = (x, y, m = 0) => (turn_ ? Math.hypot(x * rot[0] - y * rot[1] - cam.x, x * rot[1] + y * rot[0] - cam.y) < R + m : Math.abs(x - cam.x) < hw + m && Math.abs(y - cam.y) < hh + m); this.begin(cam, z, rot);
    this.list(this.big, this.bigs, seen, 1, 0, show, 200); this.list(this.things, this.deco, seen, 1, 0.5, show, 0); this.list(this.things, this.young, seen, 1, 0.5, show, 0); this.crowd(cam, ants, z, seen, show, o.flash);
  }
  begin(cam, z, rot) { const gl = this.gl, S = this.sprite; gl.useProgram(S.p); gl.bindVertexArray(this.vao); gl.uniform2f(S.u.res, this.canvas.width, this.canvas.height); gl.uniform2f(S.u.cam, cam.x, cam.y); gl.uniform2f(S.u.rot, ...rot); gl.uniform1f(S.u.z, z); gl.uniform3f(S.u.hue, ...this.hue); gl.uniform3f(S.u.ink, ...INK); gl.uniform1i(S.u.art, 0); }
  send(s, n, reach, crisp) { if (!n) return; const gl = this.gl; this.mips(s); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, s.t); gl.uniform1f(this.sprite.u.reach, reach); gl.uniform1f(this.sprite.u.crisp, crisp); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); if (this.room < n) { this.room = Math.ceil(n * 1.4) + 256; gl.bufferData(gl.ARRAY_BUFFER, this.room * 32, gl.STREAM_DRAW); } else gl.bufferData(gl.ARRAY_BUFFER, this.room * 32, gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, n * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  grow(n) { if (n * 8 > this.data.length) { const d = new Float32Array(n * 10); d.set(this.data); this.data = d; } return this.data; }
  list(s, l, seen, span, crisp, show, m) { if (!l) return; let n = 0; const d = this.grow(l.length / 8 + 1); for (let i = 0; i < l.length; i += 8) { if (!seen(l[i], l[i + 1], m)) continue; const j = n++ * 8; for (let k = 0; k < 8; k++) d[j + k] = l[i + k]; d[j + 6] *= show; } this.send(s, n, span / 2, crisp); }
  crowd(cam, ants, z, seen, show, flash) {
    if (!ants) return; const c = this.colony, px = LONG * z, L = px < 15 ? 0 : px < 62 ? 1 : 2, d = this.grow(ants.n + ants.corpses.length + 300), bulk = c.kinds.map(k => able(k.g).bulk * LONG), slot = L === 2 ? new Map() : null, kindAt = k => { if (!slot) return c.kinds[k].slot * STEPS_; let q = slot.get(k); if (q === undefined) { if (slot.size >= 3) q = -1; else q = this.close(c.kinds[k]) * STEPS_; slot.set(k, q); } return q; }; let n = 0, later = [], loads = [];
    const ant = (x, y, a, size, k, walk, tone) => { const b = kindAt(k), f = (((Math.floor((walk / (size * 0.62)) * STEPS_) % STEPS_) + STEPS_) % STEPS_); if (b < 0) { later.push([x, y, a, size, c.kinds[k].slot * STEPS_ + f, tone]); return; } const j = n++ * 8; d[j] = x; d[j + 1] = y; d[j + 2] = a; d[j + 3] = size; d[j + 4] = b + f; d[j + 5] = tone; d[j + 6] = show; d[j + 7] = 1; };
    for (const o of ants.corpses) if (seen(o.x, o.y)) ant(o.x, o.y, o.a, bulk[o.kind] * 0.9, o.kind, 2, -clamp(o.t / 6, 0, 0.9));
    for (let i = 0; i < ants.n; i++) { const x = ants.x[i], y = ants.y[i]; if (!seen(x, y)) continue; const b = bulk[ants.kind[i]] * (0.5 + 0.5 * ants.size[i]); ant(x, y, ants.a[i], b, ants.kind[i], ants.walk[i], Math.max(ants.tone[i] * 0.9, flash ? flash(x, y) : 0)); const k = ants.carry[i]; if (k && px > 5) loads.push(x + Math.cos(ants.a[i]) * b * 0.46, y + Math.sin(ants.a[i]) * b * 0.46, ants.a[i], k === DEAD ? 11 : k === SOIL ? 5.5 : 5.2, k === SOIL ? TH.clod : k === DEAD ? TH.clod : TH.grain, 0, show, 1); }
    const blown = px * REACH * 2 > 360; this.send(L === 2 ? this.large : this.levels[L], n, REACH, L ? (blown ? 2 : 0.15) : 0.85); if (later.length) { n = 0; for (const [x, y, a, s, f, tone] of later) { const j = n++ * 8; d.set([x, y, a, s, f, tone, show, 1], j); } this.send(this.levels[1], n, REACH, 0.15); } this.list(this.things, loads, () => true, 1, 0.4, show, 0);
    // she who laid them all
    const u = ants.queen, home = c.nest.rooms[0], qk = this.close(c.kinds[home.kind], true), long = LONG * 3.6; if (seen(home.x + u.x, home.y + u.y, 60)) { d.set([home.x + u.x, home.y + u.y, u.a, long, qk * STEPS_ + (Math.floor(((u.w || 0) / (long * 0.3)) * STEPS_) % STEPS_), 0, show, 1], 0); this.send(this.large, 1, REACH, long * z * REACH * 2 > 360 ? 2 : 0); }
  }
  size(w, h, dpr) { this.dpr = dpr; const W_ = Math.round(w * dpr), H = Math.round(h * dpr); if (this.canvas.width !== W_ || this.canvas.height !== H) { this.canvas.width = W_; this.canvas.height = H; } }
}
