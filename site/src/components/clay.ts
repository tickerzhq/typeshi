import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { STROKES } from "@/lib/marks";

// One clay tablet. Every mark on it is eight strokes, one per bit of a message, pressed into a height map
// that the tablet's shader reads for its light, its shadows and the pale pigment rubbed into marks that were understood.
export type Cell = { x: number; y: number; size: number };
export type View = { x: number; y: number; scale: number; tilt: number; turn: number; roll: number; light: [number, number, number] };

const HALF = [1, 1.28, 0.2] as const, MAP = 1024, MAP_H = 1312;

const hash = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;

const quad = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// The clay before anyone writes on it: hand smoothing, grit, pits and drying cracks. R height, G tone, B pits.
const bake = `precision highp float;varying vec2 vUv;${hash}
float crack(vec2 p){vec2 w=vec2(fbm(p*1.3),fbm(p*1.3+9.))*1.5;p+=w;vec2 n=floor(p),f=fract(p);float a=8.,b=8.;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=hash2(n+g);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){vec2 p=vUv*vec2(1.,1.28);
float smear=fbm(vec2(p.x*3.+fbm(p*2.)*1.2,p.y*16.));
float h=fbm(p*2.6)*1.5+fbm(p*7.)*.55+smear*.34+fbm(p*38.)*.20+vn(p*300.)*.045;
float pits=0.;for(int k=0;k<3;k++){float s=k==0?26.:k==1?61.:120.;vec2 q=p*s,c=floor(q);vec2 o=hash2(c+float(k)*17.);float r=.10+.26*hash(c+3.);float on=step(k==2?.90:.955,hash(c+11.))*step(.42,fbm(p*3.+5.));pits=max(pits,on*smoothstep(r,r*.35,length(fract(q)-mix(vec2(.35),vec2(.65),o)))*(k==0?1.:.6));}
float c=crack(p*2.1+3.);float where=smoothstep(.46,.62,fbm(p*1.7+21.));float line=smoothstep(.035,.0,c)*where;
h-=pits*.26+line*.8;
gl_FragColor=vec4(h,fbm(p*3.+40.)*.6+fbm(p*24.+4.)*.4,max(pits,line),1.);}`;

// One stroke: a stylus corner pushed in at the head and dragged out to a point, or a round reed end.
const stampV = `attribute vec4 place;attribute vec4 state;varying vec2 q;varying vec4 s;
void main(){q=position.xy*1.35;s=state;float c=cos(place.w),n=sin(place.w);vec2 p=mat2(c,n,-n,c)*(q*place.z);gl_Position=vec4((place.xy+p)*vec2(1.,${(1 / 1.28).toFixed(5)}),0.,1.);}`;
const stampF = `precision highp float;varying vec2 q;varying vec4 s;
void main(){float d,e;
if(s.z>.5){float r=length(q*vec2(1.,1.08)-vec2(0.,.04));e=r-.46;d=smoothstep(.0,-.2,e)*(.82+.28*q.y);}
else{float t=(q.x+1.)*.5;float w=.40*pow(1.-clamp(t,0.,1.),1.25)+.055;float a=abs(q.y);
e=max(a-w,max(-q.x-1.+a*.42,q.x-1.));float v=1.-clamp(a/w,0.,1.);d=smoothstep(.015,-.045,e)*(v*.72+.28*smoothstep(0.,-.06,e))*mix(1.12,.34,clamp(t,0.,1.));}
float rim=smoothstep(.20,.0,abs(e-.05))*step(0.,e+.02);
gl_FragColor=vec4(max(d,0.)*s.x,smoothstep(.02,-.05,e)*s.x*s.y,rim*s.x,1.);}`;

const vert = `varying vec3 P;varying vec3 N;varying vec3 W;varying vec3 T;varying vec3 B;varying float chip;attribute float broken;
void main(){P=position;N=normalize(normalMatrix*normal);T=normalize(normalMatrix*vec3(1,0,0));B=normalize(normalMatrix*vec3(0,1,0));chip=broken;vec4 m=modelViewMatrix*vec4(position,1.);W=m.xyz;gl_Position=projectionMatrix*m;}`;

const frag = `precision highp float;varying vec3 P;varying vec3 N;varying vec3 W;varying vec3 T;varying vec3 B;varying float chip;
uniform sampler2D clay,marks;uniform vec3 key;uniform float press,fine,shade;${hash}
vec2 at(vec2 p){return p/vec2(2.,2.56)+.5;}
float face;
float height(vec2 u){vec4 m=texture2D(marks,u);return texture2D(clay,u).r*.026*fine+(m.b*(.003+.009*texture2D(clay,u*1.7).g)-m.r*.078*press)*face;}
float D(float n,float a){float a2=a*a;float d=n*n*(a2-1.)+1.;return a2/(3.14159*d*d);}
vec3 light(vec3 n,vec3 v,vec3 l,vec3 c,vec3 al,float sh,float rough){float nl=dot(n,l);vec3 h=normalize(l+v);
vec3 wrap=mix(vec3(max(nl,0.)),clamp((nl+vec3(.34,.16,.09))/1.3,0.,1.),.45);
float f=.04+.96*pow(1.-max(dot(h,v),0.),5.);float sp=D(max(dot(n,h),0.),rough)*f*.28;return c*(al*wrap*mix(.05,1.,sh)+sp*max(nl,0.)*sh);}
void main(){vec3 n0=normalize(N),v=normalize(-W);
vec3 an=abs(normalize(cross(dFdx(P),dFdy(P))));
bool front=P.z>0.&&an.z>.35;face=P.z>0.?smoothstep(.35,.7,an.z):0.;
vec2 u=an.z>.35?at(P.xy):an.x>an.y?fract(vec2(P.z*1.1,P.y*.42)+.21):fract(vec2(P.x*.42,P.z*1.1)+.63);
vec2 e=vec2(1./${MAP}.,1./${MAP_H}.);
float hx=height(u+vec2(e.x,0.))-height(u-vec2(e.x,0.)),hy=height(u+vec2(0.,e.y))-height(u-vec2(0.,e.y));
vec2 g=vec2(hx/(2.*e.x*2.),hy/(2.*e.y*2.56))*(1.+chip*2.2);
vec3 t=normalize(T-n0*dot(T,n0)),b=normalize(B-n0*dot(B,n0));
vec3 n=normalize(n0-t*g.x-b*g.y);
vec4 c=texture2D(clay,u),m=texture2D(marks,u);
vec3 L=normalize(key);
float sh=1.;
if(front){vec3 ld=vec3(dot(L,t),dot(L,b),max(dot(L,n0),.04));vec2 dir=ld.xy/ld.z;float h0=height(u);float j=hash(gl_FragCoord.xy);
for(int i=1;i<=18;i++){float z=.074*(float(i)-j*.8)/18.;vec2 q=u+dir*z/vec2(2.,2.56);float o=height(q)-(h0+z);sh=min(sh,1.-smoothstep(-.004,.016,o));}}
float around=textureLod(marks,u,4.5).r*face;
float ao=clamp(1.-(m.r*.62-around*.15)*face*press-c.b*.45,.18,1.);
vec3 al=mix(vec3(.105,.070,.052),vec3(.255,.186,.140),smoothstep(.28,.70,c.g));
al=mix(al,vec3(.50,.40,.31),smoothstep(1.35,1.85,c.r)*.45);
al*=1.-c.b*.38;al=mix(al,al*vec3(.70,.60,.54),chip*.55);
float pig=m.g*face*smoothstep(.10,.50,c.g);
al=mix(al,vec3(.97,.94,.86),pig);ao=mix(ao,1.,pig*.9);sh=mix(sh,max(sh,.8),pig);n=normalize(mix(n,n0,pig*.72));
float fall=mix(.16,1.12,smoothstep(-1.5,1.15,dot(P.xy,normalize(key.xy+vec2(1e-4)))));
vec3 col=light(n,v,L,vec3(1.,.845,.69)*3.0*fall,al,sh,.50);
col+=light(n,v,normalize(vec3(-.75,-.35,.35)),vec3(.15,.27,.28)*mix(.55,.35,pig),al,1.,.7)*ao;
col+=light(n,v,normalize(vec3(.25,.9,-.55)),vec3(.45,.72,.74)*.55,al,1.,.5)*ao;
col+=al*vec3(.030,.040,.043)*ao;col*=mix(.55,1.,ao)*shade;
col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
col=pow(clamp(col,0.,1.),vec3(1./2.2));col+=(hash(gl_FragCoord.xy+3.)-.5)*.018;
gl_FragColor=vec4(col,1.);}`;

function wobble(x: number, y: number, z: number) {
  return Math.sin(x * 2.1 + y * 1.3 + 0.4) * 0.5 + Math.sin(y * 3.7 - z * 2.9 + 1.9) * 0.3 + Math.sin(x * 5.3 + z * 4.1 - y * 2.3) * 0.2;
}

// Shaped by hand: a cushion with uneven sides and one corner long gone.
function slab(detail: number) {
  let geo: THREE.BufferGeometry = new THREE.BoxGeometry(2, 2, 2, detail, Math.round(detail * 1.28), Math.round(detail / 5));
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  geo = mergeVertices(geo, 1e-4);
  const p = geo.attributes.position, broken = new Float32Array(p.count), r = 0.19;
  const cut = new THREE.Vector3(0.80, 0.60, 0.10).normalize(), v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) * HALF[0], p.getY(i) * HALF[1], p.getZ(i) * HALF[2]);
    q.set(Math.max(-HALF[0] + r, Math.min(HALF[0] - r, v.x)), Math.max(-HALF[1] + r, Math.min(HALF[1] - r, v.y)), 0);
    const d = v.clone().sub(q);
    // Round the edge in the plane of the face and across its thickness.
    const len = Math.hypot(d.x, d.y, d.z) || 1, k = Math.max(Math.abs(d.x) / r, Math.abs(d.y) / r, Math.abs(d.z) / HALF[2]);
    d.multiplyScalar((r * k) / len);
    v.copy(q).add(d);
    const fx = 1 - (v.x / HALF[0]) ** 2, fy = 1 - (v.y / HALF[1]) ** 2;
    v.z += Math.sign(v.z) * 0.075 * Math.max(0, fx) ** 0.7 * Math.max(0, fy) ** 0.7;
    const w = wobble(v.x, v.y, v.z);
    v.x *= 1 + 0.022 * w;
    v.y *= 1 + 0.016 * wobble(v.y + 3, v.x, v.z);
    v.z += 0.010 * wobble(v.x * 1.7, v.y * 1.7, 2);
    const over = cut.dot(v) - 1.235 - 0.030 * Math.sin(v.y * 19 + v.z * 13) - 0.022 * Math.sin(v.x * 31 - v.z * 23) - 0.010 * Math.sin((v.x + v.y) * 71 + v.z * 47);
    if (over > 0) {
      v.addScaledVector(cut, -over);
      broken[i] = Math.min(1, over * 40);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.setAttribute("broken", new THREE.BufferAttribute(broken, 1));
  geo.computeVertexNormals();
  return geo;
}

export class Tablet {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private marks: THREE.WebGLRenderTarget;
  private clay: THREE.WebGLRenderTarget;
  private stampScene = new THREE.Scene();
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private place: THREE.InstancedBufferAttribute;
  private state: THREE.InstancedBufferAttribute;
  private want: Float32Array;
  private wait: Float32Array;
  private dirty = true;
  readonly cells: Cell[];

  constructor(canvas: HTMLCanvasElement, cells: Cell[], detail: number, private ratio: number) {
    this.cells = cells;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(ratio);
    this.camera.position.z = 9;
    const half = this.renderer.extensions.has("EXT_color_buffer_float") || this.renderer.extensions.has("EXT_color_buffer_half_float");
    const map = () => new THREE.WebGLRenderTarget(MAP, MAP_H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping });
    this.marks = map();
    this.clay = map();
    const once = new THREE.Scene(), sheet = new THREE.PlaneGeometry(2, 2), made = new THREE.ShaderMaterial({ vertexShader: quad, fragmentShader: bake, depthTest: false });
    once.add(new THREE.Mesh(sheet, made));
    this.renderer.setRenderTarget(this.clay);
    this.renderer.render(once, this.flat);
    this.renderer.setRenderTarget(null);
    made.dispose();

    const n = cells.length * STROKES.length, stamp = new THREE.InstancedBufferGeometry();
    stamp.index = sheet.index;
    stamp.setAttribute("position", sheet.attributes.position);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.want = new Float32Array(n * 2);
    this.wait = new Float32Array(n);
    cells.forEach((c, i) => STROKES.forEach((s, j) => {
      const k = i * STROKES.length + j;
      this.place.setXYZW(k, c.x + s.x * c.size, (c.y + s.y * c.size) , s.r * c.size, s.a);
      this.state.setXYZW(k, 0, 0, s.round ? 1 : 0, 0);
    }));
    stamp.setAttribute("place", this.place);
    stamp.setAttribute("state", this.state);
    const ink = new THREE.ShaderMaterial({ vertexShader: stampV, fragmentShader: stampF, depthTest: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const all = new THREE.Mesh(stamp, ink);
    all.frustumCulled = false;
    this.stampScene.add(all);

    this.mesh = new THREE.Mesh(slab(detail), new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { clay: { value: this.clay.texture }, marks: { value: this.marks.texture }, key: { value: new THREE.Vector3(1, 1, 1) }, press: { value: 1 }, fine: { value: 1 }, shade: { value: 1 } } }));
    this.scene.add(this.mesh);
  }

  /** Ask for a mark in a cell. It is pressed stroke by stroke, or smoothed away when `bits` is null. */
  set(cell: number, bits: number | null, understood: boolean, delay = 0) {
    for (let j = 0; j < STROKES.length; j++) {
      const k = cell * STROKES.length + j, on = bits !== null && (bits >> j) & 1 ? 1 : 0;
      if (this.want[k * 2] !== on) this.wait[k] = delay + (on ? j * 0.045 : 0);
      this.want[k * 2] = on;
      this.want[k * 2 + 1] = understood ? 1 : 0;
    }
  }

  /** Move every mark toward what was asked. `dt` of Infinity finishes at once. Returns true while something moves. */
  step(dt: number) {
    let moving = false;
    for (let k = 0; k < this.wait.length; k++) {
      if (this.wait[k] > 0) {
        this.wait[k] -= dt;
        moving = true;
        if (this.wait[k] > 0) continue;
      }
      const d = this.state.getX(k), p = this.state.getY(k), to = this.want[k * 2], tp = this.want[k * 2 + 1];
      if (d === to && p === tp) continue;
      const near = (a: number, b: number, rate: number) => (Math.abs(b - a) < 0.004 || dt === Infinity ? b : a + (b - a) * (1 - Math.exp(-dt * rate)));
      this.state.setX(k, near(d, to, to > d ? 15 : 5));
      this.state.setY(k, near(p, tp, 4));
      moving = this.dirty = true;
    }
    return moving;
  }

  size(w: number, h: number) {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  slower() {
    this.ratio = Math.max(0.75, this.ratio * 0.8);
  }

  draw(v: View) {
    if (this.dirty) {
      this.state.needsUpdate = true;
      this.renderer.setRenderTarget(this.marks);
      this.renderer.setClearColor(0, 0);
      this.renderer.clear();
      this.renderer.render(this.stampScene, this.flat);
      this.renderer.setRenderTarget(null);
      this.dirty = false;
    }
    // Positions are in half heights of the screen, so a view reads the same at every size.
    const unit = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.z;
    this.mesh.position.set(v.x * unit * this.camera.aspect, v.y * unit, 0);
    this.mesh.scale.setScalar(v.scale);
    this.mesh.rotation.set(v.tilt, v.turn, v.roll);
    this.mesh.material.uniforms.key.value.set(...v.light);
    this.renderer.setClearColor(0, 0);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.marks.dispose();
    this.clay.dispose();
    this.stampScene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    this.renderer.dispose();
  }
}
