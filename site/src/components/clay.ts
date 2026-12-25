import * as THREE from "three";
import { STROKES } from "@/lib/marks";

// A wall of clay behind a page. Any element with data-bits is a place to press a mark: the page lays the marks out, so they
// can never land on its words, and this draws them where the page put them. Eight strokes a mark, one per bit.
const MARKS = 1600, S = STROKES.length;

const hash = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;
const full = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// Bare clay: a slow hand-made unevenness, the drag of a tool, fine grit and a few pits. R height, G tone, B pits.
const bake = `precision highp float;varying vec2 vUv;${hash}
void main(){vec2 p=vUv;float drag=fbm(vec2(p.x*3.+fbm(p*2.)*.6,p.y*26.));
float h=fbm(p*1.6)*1.1+fbm(p*6.)*.16+drag*.17+fbm(p*46.)*.10+vn(p*330.)*.045;
float pits=0.;for(int k=0;k<2;k++){float s=k==0?31.:83.;vec2 q=p*s,c=floor(q);vec2 o=hash2(c+float(k)*17.);float r=.07+.16*hash(c+3.);float on=step(.955,hash(c+11.))*step(.45,fbm(p*3.+5.));pits=max(pits,on*smoothstep(r,r*.35,length(fract(q)-mix(vec2(.35),vec2(.65),o))));}
gl_FragColor=vec4(h-pits*.16,fbm(p*3.+40.)*.55+fbm(p*28.+4.)*.45,pits,1.);}`;

// One stroke: a stylus corner pushed in at the head and drawn out to a point, or the round end of a reed.
const stampV = `attribute vec4 place;attribute vec4 state;uniform vec2 size;varying vec2 q;varying vec4 s;
void main(){q=position.xy*1.35;s=state;float c=cos(place.w),n=sin(place.w);vec2 p=place.xy+mat2(c,n,-n,c)*(q*place.z);gl_Position=vec4(p/size*2.-1.,0.,1.);}`;
const stampF = `precision highp float;varying vec2 q;varying vec4 s;
void main(){float d,e;
if(s.z>.5){float r=length(q*vec2(1.,1.08)-vec2(0.,.04));e=r-.52;d=smoothstep(.0,-.24,e)*(.8+.28*q.y);}
else{float t=(q.x+1.)*.5;float w=.30*pow(1.-clamp(t,0.,1.),1.5)+.040;float a=abs(q.y);
e=max(a-w,max(-q.x-1.+a*.42,q.x-1.));float v=1.-clamp(a/w,0.,1.);d=smoothstep(.015,-.045,e)*(v*.72+.28*smoothstep(0.,-.06,e))*mix(1.12,.34,clamp(t,0.,1.));}
float rim=smoothstep(.20,.0,abs(e-.05))*step(0.,e+.02);
gl_FragColor=vec4(max(d,0.)*s.x*s.w,smoothstep(.02,-.05,e)*min(s.x*1.4,1.)*min(s.y,1.),rim*s.x*s.w,smoothstep(.02,-.05,e)*clamp(s.y-1.,0.,1.));}`;

// R is depth and B is the rim, both over 64 px, so a big mark is a deep one.
const wall = `precision highp float;varying vec2 vUv;uniform sampler2D clay,marks;uniform vec2 size;uniform float scroll,pale;uniform vec3 lamp;uniform vec3 lampTone;${hash}
vec2 earth(vec2 p){return vec2(p.x,p.y-scroll)/980.;}
float height(vec2 p){vec4 m=texture2D(marks,p/size);return texture2D(clay,earth(p)).r*9.-m.r*64.+m.b*9.;}
void main(){vec2 p=vUv*size;float e=1.1;
float hx=height(p+vec2(e,0.))-height(p-vec2(e,0.)),hy=height(p+vec2(0.,e))-height(p-vec2(0.,e));
vec3 n=normalize(vec3(-hx/(2.*e),-hy/(2.*e),1.));
vec4 c=texture2D(clay,earth(p)),m=texture2D(marks,p/size);
vec2 from=(lamp.xy-size*.5)/size*2.;vec3 L=normalize(vec3(normalize(from+vec2(.001))*1.,.34));float far=length((lamp.xy-p)/size);
float h0=height(p),sh=1.,j=hash(gl_FragCoord.xy);vec2 dir=L.xy/L.z;float reach=min(26.,texture2DLodEXT_(marks,p/size));
for(int i=1;i<=14;i++){float z=reach*(float(i)-j*.85)/14.;float o=height(p+dir*z)-(h0+z);sh=min(sh,1.-smoothstep(-.4,3.2,o));}
float ao=clamp(1.-m.r*1.15-c.b*.4,.16,1.);
vec3 dark=mix(vec3(.0165,.0160,.0158),vec3(.0235,.0220,.0212),smoothstep(.30,.68,c.g)),light=mix(vec3(.60,.575,.53),vec3(.70,.675,.625),smoothstep(.30,.68,c.g));
vec3 al=mix(dark,light,pale);al*=1.-c.b*.35;
float pig=m.g*smoothstep(.02,.40,c.g);vec3 ink=mix(mix(vec3(.90,.86,.77),vec3(.030,.034,.036),pale),mix(vec3(.10,.62,.58),vec3(.0,.20,.19),pale),m.a);
al=mix(al,ink,pig);sh=mix(sh,max(sh,.72),pig);ao=mix(ao,1.,pig*.85);n=normalize(mix(n,vec3(0.,0.,1.),pig*.55));
float nl=max(dot(n,L),0.),fall=mix(1.,.10,smoothstep(.05,1.25,far));
float sp=0.;
vec3 col=lampTone*(al*mix(nl,(nl+.22)/1.22,.4)*mix(.06,1.,sh)+sp*sh*nl)*fall*mix(7.2,3.4,pale);
col+=al*mix(vec3(.16,.27,.28),vec3(.34,.37,.38),pale)*ao*(.55+.45*n.y);
col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(1./2.2));
gl_FragColor=vec4(col+(hash(gl_FragCoord.xy+3.)-.5)*.016,1.);}`.replace("texture2DLodEXT_(marks,p/size)", "4.+textureLod(marks,p/size,5.).r*220.");

type Mark = { el: HTMLElement; at: Float32Array; pale: number; wait: Float32Array; x: number; y: number; size: number; seen: number };

export class Clay {
  private renderer: THREE.WebGLRenderer;
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private walls = new THREE.Scene();
  private stamps = new THREE.Scene();
  private look: THREE.ShaderMaterial;
  private press: THREE.ShaderMaterial;
  private geo = new THREE.InstancedBufferGeometry();
  private place = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * S * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private state = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * S * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private clay: THREE.WebGLRenderTarget;
  private marks: THREE.WebGLRenderTarget;
  private known = new Map<HTMLElement, Mark>();
  private w = 1;
  private h = 1;
  private turn = 0;

  constructor(private canvas: HTMLCanvasElement, private ratio: number, pale = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    const gl = this.renderer.extensions, half = gl.has("EXT_color_buffer_float") || gl.has("EXT_color_buffer_half_float");
    const map = (n: number, wrap: THREE.Wrapping) => new THREE.WebGLRenderTarget(n, n, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false, wrapS: wrap, wrapT: wrap });
    this.clay = map(1024, THREE.MirroredRepeatWrapping);
    this.marks = map(4, THREE.ClampToEdgeWrapping);
    const sheet = new THREE.PlaneGeometry(2, 2), made = new THREE.ShaderMaterial({ vertexShader: full, fragmentShader: bake, depthTest: false }), once = new THREE.Mesh(sheet, made);
    this.renderer.setRenderTarget(this.clay);
    this.renderer.render(once, this.flat);
    made.dispose();
    const size = { value: new THREE.Vector2(1, 1) };
    this.look = new THREE.ShaderMaterial({ vertexShader: full, fragmentShader: wall, depthTest: false, uniforms: { clay: { value: this.clay.texture }, marks: { value: this.marks.texture }, size, scroll: { value: 0 }, pale: { value: pale ? 1 : 0 }, lamp: { value: new THREE.Vector3() }, lampTone: { value: pale ? new THREE.Vector3(1, 0.97, 0.92) : new THREE.Vector3(1, 0.86, 0.70) } } });
    this.press = new THREE.ShaderMaterial({ vertexShader: stampV, fragmentShader: stampF, depthTest: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { size } });
    this.walls.add(new THREE.Mesh(sheet, this.look));
    this.geo.index = sheet.index;
    this.geo.setAttribute("position", sheet.attributes.position);
    this.geo.setAttribute("place", this.place);
    this.geo.setAttribute("state", this.state);
    const all = new THREE.Mesh(this.geo, this.press);
    all.frustumCulled = false;
    this.stamps.add(all);
  }

  size() {
    this.w = Math.max(1, this.canvas.clientWidth);
    this.h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.w, this.h, false);
    this.marks.setSize(Math.round(this.w * this.ratio), Math.round(this.h * this.ratio));
    this.look.uniforms.size.value.set(this.w, this.h);
  }

  /** Fewer pixels, for a machine that cannot keep up. */
  slower() {
    if (this.ratio <= 0.7) return false;
    this.ratio = Math.max(0.7, this.ratio * 0.8);
    this.size();
    return true;
  }

  /** Read the marks from the page and draw. The lamp is in canvas pixels. Returns true while a mark is still moving. */
  draw(root: ParentNode, dt: number, lamp: [number, number, number], scroll: number) {
    const box = this.canvas.getBoundingClientRect(), P = this.place.array as Float32Array, Q = this.state.array as Float32Array;
    let moving = false, n = 0;
    this.turn++;
    for (const el of root.querySelectorAll<HTMLElement>("[data-bits]")) {
      const r = el.getBoundingClientRect(), bits = Number(el.dataset.bits), pale = { mine: 2, true: 1, soft: 0.8 }[el.dataset.pale ?? ""] ?? 0;
      let m = this.known.get(el);
      if (!m) this.known.set(el, (m = { el, at: new Float32Array(S), wait: new Float32Array(S).fill(-1), pale: 0, x: 0, y: 0, size: 0, seen: 0 }));
      m.seen = this.turn;
      m.size = r.width / 2.5;
      m.x = r.left - box.left + r.width / 2;
      m.y = this.h - (r.top - box.top + r.height / 2);
      const near = (a: number, b: number, rate: number) => { if (a === b) return b; if (dt === Infinity || Math.abs(b - a) < 0.005) { moving = true; return b; } moving = true; return a + (b - a) * (1 - Math.exp(-dt * rate)); };
      m.pale = near(m.pale, pale, 7);
      const out = r.bottom < box.top - 40 || r.top > box.bottom + 40;
      for (let j = 0; j < S; j++) {
        const to = (bits >> j) & 1;
        m.at[j] = near(m.at[j], to, to ? 16 : 12);
        if (out || m.at[j] === 0 || n >= MARKS * S) continue;
        const s = STROKES[j];
        const k = n * 4;
        P[k] = m.x + s.x * m.size; P[k + 1] = m.y + s.y * m.size; P[k + 2] = s.r * m.size; P[k + 3] = s.a;
        Q[k] = m.at[j]; Q[k + 1] = m.pale; Q[k + 2] = s.round ? 1 : 0; Q[k + 3] = Math.min(1.6, m.size / 170);
        n++;
      }
    }
    for (const [el, m] of this.known) if (m.seen !== this.turn) this.known.delete(el);
    this.geo.instanceCount = n;
    this.place.needsUpdate = this.state.needsUpdate = true;
    this.renderer.setRenderTarget(this.marks);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear();
    this.renderer.render(this.stamps, this.flat);
    this.renderer.setRenderTarget(null);
    this.look.uniforms.lamp.value.set(lamp[0], this.h - lamp[1], lamp[2]);
    this.look.uniforms.scroll.value = -scroll;
    this.renderer.render(this.walls, this.flat);
    return moving;
  }

  dispose() {
    this.geo.dispose();
    this.look.dispose();
    this.press.dispose();
    this.clay.dispose();
    this.marks.dispose();
    this.renderer.dispose();
  }
}

/** Light a page of clay and keep it lit. The lamp follows the pointer, or drifts where there is none. Throws without WebGL. */
export function light(page: HTMLElement, el: HTMLCanvasElement, pale: boolean, lost: () => void) {
  const clay = new Clay(el, Math.min(devicePixelRatio, innerWidth < 900 ? 1.5 : 1.35), pale), reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0, then = 0, seen = true, hot = 0, slow = 0, lx = 0.9, ly = 0.08, tx = lx, ty = ly, held = 0;
  const wake = (ms = 1200) => { hot = Math.max(hot, performance.now() + ms); if (!frame && seen && !document.hidden) { then = performance.now(); frame = requestAnimationFrame(tick); } };
  const tick = (t: number) => {
    frame = 0;
    if (!seen || document.hidden) return;
    const gap = t - then, still = reduce.matches, dt = Math.min(0.05, Math.max(0.001, gap / 1000));
    then = t;
    slow = gap > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 14 && clay.slower()) slow = 0;
    // With nobody holding the lamp it wanders, slowly.
    if (!still && t - held > 4000) { tx = 0.86 + 0.12 * Math.cos(t / 5200); ty = 0.1 + 0.1 * Math.sin(t / 3900); }
    const k = still ? 1 : 1 - Math.exp(-dt * 5);
    lx += (tx - lx) * k; ly += (ty - ly) * k;
    const w = el.clientWidth, h = el.clientHeight;
    const moving = clay.draw(page, still ? Infinity : dt, [lx * w, ly * h, Math.max(150, Math.min(w, h) * 0.3)], page.getBoundingClientRect().top - el.getBoundingClientRect().top);
    el.dataset.ready = "";
    if (moving || t < hot || !still) { frame = requestAnimationFrame(tick); }
  };
  const point = (e: PointerEvent) => { if (reduce.matches) return; const b = el.getBoundingClientRect(); held = performance.now(); tx = (e.clientX - b.left) / b.width; ty = (e.clientY - b.top) / b.height; wake(); };
  const size = new ResizeObserver(() => { clay.size(); wake(); }), here = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); });
  const changed = new MutationObserver(() => wake()), again = () => wake(), gone = (e: Event) => { e.preventDefault(); lost(); };
  size.observe(el); here.observe(el);
  changed.observe(page, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-bits", "data-pale"] });
  addEventListener("scroll", again, { passive: true });
  addEventListener("pointermove", point, { passive: true });
  document.addEventListener("visibilitychange", again);
  el.addEventListener("webglcontextlost", gone);
  return () => {
    cancelAnimationFrame(frame); size.disconnect(); here.disconnect(); changed.disconnect();
    removeEventListener("scroll", again); removeEventListener("pointermove", point); document.removeEventListener("visibilitychange", again);
    el.removeEventListener("webglcontextlost", gone); clay.dispose();
  };
}
