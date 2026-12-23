/* Two arms: an iced matcha latte (latte.js) on the left and a pint on the right.
   - Arm motion: each glass is a cannon-es rigid body chased by a spring-damper "wrist"; glasses really collide on a cheers.
   - Beer: a shallow-water (virtual pipe) solver on a disc grid, run in the glass's own accelerating, tilting frame,
     so slosh, pour-out and draining come from the motion rather than from keyframes. */
import * as THREE from 'three';
import * as CANNON from '../vendor/cannon-es.js';
import { Latte } from './latte.js?v=1';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const { sin, cos, PI, max, min, hypot, random, floor, abs, exp } = Math;
const G = 98, H = 1.52, RB = .285, RT = .425, RM = .36;          // units: decimetres
const innerR = y => RB + (RT - RB) * Math.pow(min(1, max(0, y / H)), .8);
const clamp = (x, a, b) => min(b, max(a, x)), ease = x => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };

export class Beer {
  constructor(n = 20) {
    this.n = n; this.dx = 2 * RM / n; this.h = new Float32Array(n * n); this.fx = new Float32Array((n + 1) * n); this.fz = new Float32Array(n * (n + 1));
    this.mask = new Uint8Array(n * n); this.rim = new Uint8Array(n * n); this.count = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = hypot(i + .5 - n / 2, j + .5 - n / 2) * this.dx; if (r < RM + this.dx * .3) { this.mask[j * n + i] = 1; this.count++; if (r > RM - this.dx * 1.2) this.rim[j * n + i] = 1; } }
    this.fill(.8); this.foam = .2; this.agit = 0;
  }
  fill(f) { for (let i = 0; i < this.h.length; i++) this.h[i] = this.mask[i] ? f * H : 0; this.fx.fill(0); this.fz.fill(0); }
  level() { let s = 0; for (const v of this.h) s += v; return s / this.count / H; }
  /* a = effective gravity in the glass frame. Returns the volume that went over the rim. */
  step(dt, a) {
    const { n, dx, h, fx, fz, mask, rim } = this, sub = clamp(Math.ceil(dt / .0014), 1, 24), d = dt / sub, gN = clamp(-a.y, 6, 170), damp = exp(-1.5 * d); let spill = 0, en = 0;
    for (let s = 0; s < sub; s++) {
      for (let j = 0; j < n; j++) for (let i = 1; i < n; i++) { const l = j * n + i - 1, r = l + 1, k = j * (n + 1) + i; if (!mask[l] || !mask[r]) continue; const up = fx[k] + (h[l] - h[r]) * gN + a.x * dx > 0 ? h[l] : h[r]; fx[k] = (fx[k] + d * ((h[l] - h[r]) * gN / dx + a.x) * up) * damp; }
      for (let j = 1; j < n; j++) for (let i = 0; i < n; i++) { const l = (j - 1) * n + i, r = l + n, k = j * n + i; if (!mask[l] || !mask[r]) continue; const up = fz[k] + (h[l] - h[r]) * gN + a.z * dx > 0 ? h[l] : h[r]; fz[k] = (fz[k] + d * ((h[l] - h[r]) * gN / dx + a.z) * up) * damp; }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i; if (!mask[c]) continue; const a0 = j * (n + 1) + i, a1 = a0 + 1, b0 = c, b1 = c + n; const out = max(0, -fx[a0]) + max(0, fx[a1]) + max(0, -fz[b0]) + max(0, fz[b1]); const lim = h[c] * dx / d; if (out > lim) { const k = lim / out; if (fx[a0] < 0) fx[a0] *= k; if (fx[a1] > 0) fx[a1] *= k; if (fz[b0] < 0) fz[b0] *= k; if (fz[b1] > 0) fz[b1] *= k; } }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i; if (!mask[c]) continue; const a0 = j * (n + 1) + i; h[c] = max(0, h[c] + (fx[a0] - fx[a0 + 1] + fz[c] - fz[c + n]) * d / dx); if (h[c] > H && rim[c]) { spill += h[c] - H; h[c] = H; } }
    }
    /* viscosity: volume-conserving smoothing of h, which also stops grid-scale spikes */
    const nu = min(.2, dt * 9); for (let pass = 0; pass < 2; pass++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i; if (!mask[c]) continue; if (i + 1 < n && mask[c + 1]) { const q = (h[c] - h[c + 1]) * nu; h[c] -= q; h[c + 1] += q; } if (j + 1 < n && mask[c + n]) { const q = (h[c] - h[c + n]) * nu; h[c] -= q; h[c + n] += q; } }
    for (let k = 0; k < fx.length; k++) en += fx[k] * fx[k]; for (let k = 0; k < fz.length; k++) en += fz[k] * fz[k];
    this.agit = Math.sqrt(en / this.count); this.foam += (min(.36, .13 + this.agit * .16) - this.foam) * (1 - exp(-dt * (this.agit > .4 ? 1.6 : .12)));
    return spill / this.count;
  }
  sample(x, z) { const { n, dx, h, mask } = this, u = clamp((x + RM) / dx - .5, 0, n - 1.001), v = clamp((z + RM) / dx - .5, 0, n - 1.001), i = floor(u), j = floor(v), f = u - i, g = v - j; let s = 0, w = 0;
    for (const [a, b, c] of [[i, j, (1 - f) * (1 - g)], [i + 1, j, f * (1 - g)], [i, j + 1, (1 - f) * g], [i + 1, j + 1, f * g]]) { const k = b * n + a; if (mask[k]) { s += h[k] * c; w += c; } } return w > 1e-4 ? s / w : 0; }
}

const SEG = 56, RINGS = 9;
function makeBeerMeshes(beer, latte) {
  const wallG = new THREE.BufferGeometry(), wp = new Float32Array((SEG + 1) * 7 * 3 + 3), wi = [];
  for (let r = 0; r < 6; r++) for (let s = 0; s < SEG; s++) { const a = r * (SEG + 1) + s, b = a + SEG + 1; wi.push(a, b, a + 1, a + 1, b, b + 1); }
  const cI = (SEG + 1) * 7; for (let s = 0; s < SEG; s++) wi.push(cI, s, s + 1);
  wallG.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wallG.setIndex(wi);
  const beerM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, tone: { value: new THREE.Color('#ff9d12') } },
    vertexShader: `varying vec3 n,v,p;void main(){p=position;vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);n=normalize(normalMatrix*vec3(position.x,-.05,position.z));gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 n,v,p;uniform float t;uniform vec3 tone;void main(){float f=abs(dot(normalize(n),normalize(v)));
      vec3 deep=tone*vec3(.42,.16,.06),lit=tone*vec3(1.05,.95,.8)+vec3(.0,.08,.02);vec3 c=mix(deep,lit,smoothstep(.05,.92,f));
      c*=.72+.38*smoothstep(0.,1.3,p.y);c+=vec3(.42,.27,.07)*smoothstep(.12,.0,abs(f-.80))*.55;c+=vec3(.5,.3,.05)*pow(1.-f,5.)*.5;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
  const skins = latte?.materials(), sigs = (geo, rows, fn) => { const a = new Float32Array(geo.attributes.position.count * 3); for (let r = 0; r < rows; r++) for (let s = 0; s <= SEG; s++) { const [q, y] = fn(r), o = (r * (SEG + 1) + s) * 3, t = s / SEG * PI * 2; a[o] = .5 + cos(t) * q * .465; a[o + 1] = .5 + sin(t) * q * .465; a[o + 2] = y; } geo.setAttribute('sig', new THREE.BufferAttribute(a, 3)); };
  if (latte) sigs(wallG, 7, r => [1, r / 6]);
  const wall = new THREE.Mesh(wallG, skins?.wall || beerM); wall.frustumCulled = false;
  const rows = 4 + RINGS, fg = new THREE.BufferGeometry(), fp = new Float32Array((SEG + 1) * rows * 3), fi = [];
  for (let r = 0; r < rows - 1; r++) for (let s = 0; s < SEG; s++) { const a = r * (SEG + 1) + s, b = a + SEG + 1; fi.push(a, b, a + 1, a + 1, b, b + 1); }
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setIndex(fi);
  const foamM = new THREE.MeshStandardMaterial({ color: '#fff3da', roughness: .92, emissive: '#ffdca0', emissiveIntensity: .16, side: THREE.DoubleSide, bumpScale: 2 });
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#999'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { const r = 1 + random() * random() * 8, a = random() * 256, b = random() * 256, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, '#fff'); g.addColorStop(.8, '#aaa'); g.addColorStop(1, '#5550'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; foamM.bumpMap = t; const uv = new Float32Array((SEG + 1) * rows * 2); for (let r = 0; r < rows; r++) for (let s = 0; s <= SEG; s++) { uv[(r * (SEG + 1) + s) * 2] = s / SEG * 4; uv[(r * (SEG + 1) + s) * 2 + 1] = r * .13; } fg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  if (latte) sigs(fg, rows, r => [r < 4 ? 1 : 1 - (r - 3) / RINGS, 1]);
  const foam = new THREE.Mesh(fg, skins?.top || foamM); foam.frustumCulled = false;
  const bumpy = latte ? .22 : 1, lump = (a, r) => bumpy * (.022 * sin(a * 5 + r * 9) + .016 * sin(a * 11 - r * 21) + .012 * sin(a * 3 + r * 33));
  const update = t => {
    beerM.uniforms.t.value = t; let k = 0; const top = [], ft = beer.foam;
    for (let s = 0; s <= SEG; s++) { const a = s / SEG * PI * 2; top.push(max(.012, beer.sample(cos(a) * RM * .97, sin(a) * RM * .97))); }
    for (let q = 0; q < 3; q++) { const o = top.slice(); for (let s = 0; s <= SEG; s++) top[s] = (o[(s + SEG - 1) % SEG] + 2 * o[s % SEG] + o[(s + 1) % SEG]) / 4; }
    for (let r = 0; r < 7; r++) for (let s = 0; s <= SEG; s++) { const a = s / SEG * PI * 2, y = top[s] * r / 6, R = innerR(y); wp[k++] = cos(a) * R; wp[k++] = y + .07; wp[k++] = sin(a) * R; }
    wp[k++] = 0; wp[k++] = .07; wp[k++] = 0; wallG.attributes.position.needsUpdate = true;
    k = 0; const dry = clamp(beer.level() * 8, .12, 1);
    for (let r = 0; r < rows; r++) for (let s = 0; s <= SEG; s++) { const a = s / SEG * PI * 2; let y, R; const f0 = ft * dry * clamp(top[s] * 6, .15, 1);
      if (r < 4) { y = top[s] - .01 + f0 * r / 3; R = innerR(min(y, H)) * (y > H ? 1 - (y - H) * .5 : 1) * (r === 3 ? .985 : 1); }
      else { const q = 1 - (r - 3) / RINGS, y0 = beer.sample(cos(a) * RM * q * .97, sin(a) * RM * q * .97), dome = 1 + .38 * (1 - q * q); y = y0 + ft * dry * clamp(y0 * 6, .1, 1) * dome + lump(a, q) * q * dry * 1.4; R = innerR(min(y, H)) * q * .985; }
      fp[k++] = cos(a) * R; fp[k++] = y + .07; fp[k++] = sin(a) * R; }
    fg.attributes.position.needsUpdate = true; fg.computeVertexNormals();
  };
  return { wall, foam, update, beerM };
}

function noiseTex(draw, w = 512, h = 512, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const plaid = noiseTex((x, w, h) => { x.fillStyle = '#c4213f'; x.fillRect(0, 0, w, h); const b = (c, p, s, a) => { x.globalAlpha = a; x.fillStyle = c; x.fillRect(p, 0, s, h); x.fillRect(0, p, w, s); }; b('#2a0f3d', 40, 120, .55); b('#2a0f3d', 300, 120, .55); b('#ffd98a', 218, 12, .8); b('#ffd98a', 472, 10, .7); b('#19a7b8', 252, 20, .5); x.globalAlpha = .13; for (let i = 0; i < w; i += 4) { x.fillStyle = i % 8 ? '#000' : '#fff'; x.fillRect(i, 0, 2, h); x.fillRect(0, i, w, 2); } });
const knit = noiseTex((x, w, h) => { x.fillStyle = '#0f8f8a'; x.fillRect(0, 0, w, h); [['#ffd02e', 70, 46], ['#fff4dc', 130, 18], ['#ff6a3d', 300, 60], ['#fff4dc', 376, 16]].forEach(([c, y, s]) => { x.fillStyle = c; x.fillRect(0, y, w, s); }); x.lineWidth = 3; for (let j = 0; j < h; j += 16) for (let i = 0; i < w; i += 16) { x.strokeStyle = '#0003'; x.beginPath(); x.moveTo(i, j); x.lineTo(i + 8, j + 12); x.lineTo(i + 16, j); x.stroke(); x.strokeStyle = '#fff2'; x.beginPath(); x.moveTo(i, j + 4); x.lineTo(i + 8, j + 16); x.lineTo(i + 16, j + 4); x.stroke(); } });
const poreTex = noiseTex((x, w, h) => { x.fillStyle = '#888'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = 90 + random() * 100 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(random() * w, random() * h, 1 + random() * 2, 1 + random() * 2); } x.strokeStyle = '#5553'; for (let i = 0; i < 500; i++) { const a = random() * w, b = random() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (random() - .5) * 22, b + (random() - .5) * 22); x.stroke(); } }, 512, 512, false);

function skinMaterial(col, flush) {
  const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: .56, sheen: .55, sheenRoughness: .5, sheenColor: new THREE.Color(flush), bumpMap: poreTex, bumpScale: .55, clearcoat: .08, clearcoatRoughness: .5 }); poreTex.repeat.set(3, 3);
  m.onBeforeCompile = s => { s.uniforms.flush = { value: new THREE.Color(flush) };
    s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = `varying vec3 vO;uniform vec3 flush;float h3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.54);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        {float a=n3(vO*70.),b=n3(vO*260.);float tip=smoothstep(-.085,-.125,vO.y)+.55*smoothstep(.016,.0,abs(vO.y+.036));diffuseColor.rgb=mix(diffuseColor.rgb,flush,clamp(tip*.34+(a-.5)*.34,0.,.6));diffuseColor.rgb*=.93+.14*b;}`)
      .replace('#include <opaque_fragment>', `{float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.6);outgoingLight+=flush*rim*.32;}\n#include <opaque_fragment>`); };
  return m;
}

export async function createArms(env) {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = .55;
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
  scene.add(new THREE.HemisphereLight('#ffc6d9', '#5a1f7a', 1.1));
  const key = new THREE.DirectionalLight('#ffe2b0', 2.7); key.position.set(-3, 5, 4); scene.add(key);
  const rimL = new THREE.DirectionalLight('#ff5fa8', 2.2); rimL.position.set(5, 2, -5); scene.add(rimL);
  const rimR = new THREE.DirectionalLight('#ffb040', 2); rimR.position.set(-5, 3, -5); scene.add(rimR);
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, 0, 0) }); world.defaultContactMaterial.restitution = .35; world.defaultContactMaterial.friction = .1;
  const L = new GLTFLoader(), [gl, gr] = await Promise.all([L.loadAsync('models/hand-left.glb'), L.loadAsync('models/hand-right.glb')]);
  const view = { w: 3, h: 3 }, arms = [], drops = [], tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();

  const glassProf = [[0, 0], [RB + .02, 0], [RB + .035, .03], ...Array.from({ length: 13 }, (_, i) => { const y = i / 12 * (H + .12); return [innerR(y) + .028, y + .05]; }), ...Array.from({ length: 13 }, (_, i) => { const y = (1 - i / 12) * (H + .12); return [innerR(y) + .006, y + .055]; }), [0, .065]].map(a => new THREE.Vector2(...a));
  const glassG = new THREE.LatheGeometry(glassProf, 64);
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 1, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.2, depthWrite: false });
  glassM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.2);float hl=smoothstep(1.,2.4,dot(outgoingLight,vec3(.333)));diffuseColor.a=clamp(.03+fr*.52+hl*.5,0.,.8);outgoingLight=mix(vec3(.86,.93,1.)*(.35+fr*.6),outgoingLight,hl);\n#include <opaque_fragment>`); };
  const dropG = new THREE.IcosahedronGeometry(1, 2), dropM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .02, transparent: true, opacity: .3, envMapIntensity: 1.6, clearcoat: 1 });

  for (const side of [-1, 1]) {
    const hand = (side < 0 ? gl : gr).scene, bones = {}; let skin; hand.updateMatrixWorld(true); hand.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) skin = o; });
    const F = ['index', 'middle', 'ring', 'pinky'];
    for (const f of F) { const c = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(s => bones[`${f}-finger-${s}`]); for (let i = 1; i < 5; i++) c[i - 1].attach(c[i]); }
    { const c = ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'].map(s => bones['thumb-' + s]); for (let i = 1; i < 4; i++) c[i - 1].attach(c[i]); }
    const fair = side < 0, mat = skinMaterial(fair ? '#e9a884' : '#a9673f', fair ? '#e2543f' : '#8e2f1c'); skin.material = mat; skin.frustumCulled = false;
    const nailM = new THREE.MeshPhysicalMaterial({ color: fair ? '#f6c4b2' : '#d99a80', roughness: .25, clearcoat: .8 }), nailG = new THREE.SphereGeometry(1, 16, 12);
    for (const f of [...F.map(f => f + '-finger-'), 'thumb-']) { const d = bones[f + 'phalanx-distal'], t = bones[f + 'tip'], n = new THREE.Mesh(nailG, nailM), s = f[0] === 't' ? 1.3 : f[0] === 'p' ? .8 : 1; n.scale.set(.0051 * s, .0016, .0062 * s); const L0 = t.position.clone(); n.position.copy(L0).multiplyScalar(.72); n.position.y += f[0] === 't' ? .0078 : .0061; d.add(n); }
    /* solved against the glass profile so every finger rests on the outside of it, thumb across the front */
    const curl = { index: [.12, 1.106, -.051], middle: [.365, .768, .504], ring: [.29, .483, .791], pinky: [.106, .09, .956] };
    const rest = {}; for (const k in bones) rest[k] = bones[k].quaternion.clone();
    const pose = g => { for (const f of F) curl[f].forEach((a, i) => { const b = bones[`${f}-finger-phalanx-${['proximal', 'intermediate', 'distal'][i]}`]; b.quaternion.copy(rest[b.name]); b.rotateX(-a * g); });
      const [tm, tp, td] = ['metacarpal', 'phalanx-proximal', 'phalanx-distal'].map(s => bones['thumb-' + s]); [tm, tp, td].forEach(b => b.quaternion.copy(rest[b.name])); tm.rotateX(.133); tm.rotateY(side * .646); tm.rotateZ(-side * .31); tp.rotateX(-.905 * g); td.rotateX(-.027 * g); };
    pose(1);

    /* hand frame → glass frame */
    const S = 10.8, holder = new THREE.Group(), inner = new THREE.Group(); inner.add(hand); hand.scale.setScalar(S);
    inner.matrixAutoUpdate = true; inner.quaternion.setFromRotationMatrix(tmpM.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));
    inner.position.set(side * .251, .073, .474); holder.add(inner); holder.position.y = .74; holder.rotation.y = side * .95;
    const rig = new THREE.Group(); rig.add(holder); scene.add(rig);
    const glass = new THREE.Mesh(glassG, glassM); glass.renderOrder = 5; rig.add(glass);
    const beer = new Beer(), latte = side < 0 ? new Latte(beer, { RM, H, innerR }) : null, bm = makeBeerMeshes(beer, latte); latte?.meshes(rig); bm.beerM.uniforms.tone.value.set('#e8651a'); rig.add(bm.wall, bm.foam);
    const cond = new THREE.InstancedMesh(dropG, dropM, 150), O = new THREE.Object3D(); for (let i = 0; i < 150; i++) { const a = random() * 7, y = .1 + random() * 1.25, r = innerR(y) + .03, s = .005 + random() * random() * .016; O.position.set(cos(a) * r, y + .05, sin(a) * r); O.rotation.y = -a; O.scale.set(s * .5, s * 1.15, s); O.updateMatrix(); cond.setMatrixAt(i, O.matrix); } cond.renderOrder = 6; rig.add(cond);
    const BN = 46, bub = new THREE.InstancedMesh(dropG, new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .75 }), BN), bs = Array.from({ length: BN }, () => ({ a: random() * 7, y: random() * 1.2, v: .25 + random() * .4, s: .006 + random() * .009 })); bub.frustumCulled = false; if (!latte) rig.add(bub);

    /* sleeve and wrist */
    const sleeveG = new THREE.CylinderGeometry(.62, .375, 3.4, 48, 60, true); sleeveG.translate(0, 1.7, 0); { const p = sleeveG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), w = min(1, y * 1.4); const f = 1 + w * (.045 * sin(y * 9 + a * 2) + .03 * sin(y * 17 - a * 3) + .02 * sin(a * 5 + y * 4)); p.setXYZ(i, x * f, y, z * f); } sleeveG.computeVertexNormals(); }
    const tex = (side < 0 ? plaid : knit).clone(); tex.repeat.set(2, 2.6); tex.needsUpdate = true; const cloth = new THREE.MeshPhysicalMaterial({ map: tex, bumpMap: tex, bumpScale: .8, roughness: .95, sheen: .6, sheenColor: new THREE.Color(side < 0 ? '#ff8a8a' : '#8affea'), side: THREE.DoubleSide });
    const sleeve = new THREE.Mesh(sleeveG, cloth), cuffG = new THREE.CylinderGeometry(.405, .385, .42, 48, 1, true); const cuff = new THREE.Group(), cm = cloth.clone(); cm.map = tex.clone(); cm.map.repeat.set(2, .32); cm.color.set('#e2d2dc');
    const c1 = new THREE.Mesh(cuffG, cm), lip = new THREE.Mesh(new THREE.TorusGeometry(.38, .028, 12, 48), cm), lip2 = new THREE.Mesh(new THREE.TorusGeometry(.4, .024, 12, 48), cm); lip.rotation.x = lip2.rotation.x = PI / 2; c1.position.y = .21; lip2.position.y = .42; cuff.add(c1, lip, lip2);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(.3, .262, 1.1, 32, 1, true), mat); wrist.scale.z = .84; wrist.position.y = .35;
    const fore = new THREE.Group(); fore.add(sleeve, cuff, wrist); scene.add(fore);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(.62, 3, 8, 24), cloth); scene.add(upper);

    const body = new CANNON.Body({ mass: 1, linearDamping: 0, angularDamping: 0 }); body.addShape(new CANNON.Cylinder(RT + .03, RB + .03, H + .12, 14), new CANNON.Vec3(0, (H + .12) / 2, 0)); world.addBody(body);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(.75, .6, 2.1, 10), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .8; hit.userData.arm = arms.length; rig.add(hit);
    const arm = { side, rig, fore, upper, bones, beer, latte, bm, bub, bs, body, hit, act: 'idle', at: 0, next: side < 0 ? 5 : 9, prevV: new THREE.Vector3(), acc: new THREE.Vector3(), tp: new THREE.Vector3(), te: [0, 0, 0], inHand: inner, wristB: bones.wrist, seed: side * 3 };
    arms.push(arm);
  }
  scene.userData.hits = arms.map(a => a.hit);

  /* splash droplets */
  const DN = 160, dm = new THREE.InstancedMesh(dropG, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .06, clearcoat: 1 }), DN), zero = new THREE.Matrix4().makeScale(0, 0, 0); dm.frustumCulled = false; scene.add(dm);
  for (let i = 0; i < DN; i++) { drops.push({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: .02 }); dm.setMatrixAt(i, zero); dm.setColorAt(i, new THREE.Color('#ffb52e')); } let di = 0; const tint = [new THREE.Color('#9dbb4c'), new THREE.Color('#ffb52e').multiplyScalar(1.25)];
  const splash = (p, v, n, spread, who) => { dm.instanceColor.needsUpdate = true; for (let k = 0; k < n; k++) { const d = drops[di = (di + 1) % DN]; dm.setColorAt(di, tint[who.latte ? 0 : 1]); d.p.copy(p); d.p.x += (random() - .5) * .3; d.p.z += (random() - .5) * .3; d.p.y += random() * .15; d.v.copy(v).add(tmpV.set((random() - .5) * spread, random() * spread * .8, (random() - .5) * spread)); d.l = 1.4; d.s = .008 + random() * random() * .026; } };
  let lastClink = 0, now = 0, flash = 0;
  arms[0].body.addEventListener('collide', () => { if (now - lastClink < .35) return; lastClink = now; flash = 1; for (const a of arms) { splash(tmpV.set(0, 1.62, 0).applyMatrix4(a.rig.matrixWorld).clone(), new THREE.Vector3(-a.side * 1.5, 6, .5), 20, 9, a); a.beer.foam = min(.36, a.beer.foam + .06); } });

  const start = (a, act) => { a.act = act; a.at = 0; a.lv0 = a.beer.level(); a.sip = 1; };
  const api = {
    scene, cam, arms, hits: scene.userData.hits,
    resize(w, h) { const asp = w / h, D = asp < .8 ? 14.5 : 11.6; cam.aspect = asp; cam.position.set(0, 0, D); cam.updateProjectionMatrix(); view.h = D * Math.tan(15 * PI / 180); view.w = view.h * asp; },
    cheers() { if (arms.every(a => a.act === 'idle')) arms.forEach(a => start(a, 'cheers')); },
    drink(i) { if (arms[i].act === 'idle') start(arms[i], 'drink'); },
    update(dt, t, calm) {
      now = t; const narrow = view.w < 3;
      if (!calm && t > api.nextCheers) { api.nextCheers = t + 38; api.cheers(); }
      for (const a of arms) {
        const s = a.side, bx = s * (view.w - (narrow ? min(1.12, view.w * .54) : 1.75)), by = -view.h + (narrow ? .95 : .42); a.at += dt;
        const sway = calm ? 0 : 1; let x = bx + sin(t * .7 + a.seed) * .05 * sway, y = by + sin(t * 1.1 + a.seed * 2) * .06 * sway, z = 0, tiltF = .03 * sin(t * .8 + a.seed) * sway, tiltS = -s * .07;
        if (a.act === 'idle' && !calm && t > a.next) start(a, a.beer.level() < .26 ? 'refill' : 'drink');
        if (a.act === 'drink') { // lift towards a mouth just off-screen, tip, hold, lower
          const u = a.at; if (a.lv0 - a.beer.level() > .2) a.sip *= exp(-dt * 5); const up = ease(u / 1.1) * (1 - ease((u - 5) / 1.3)), lv = a.beer.level(), need = clamp(1.62 - lv * 1.0, .62, 1.5), tip = ease((u - .8) / 2.2) * (1 - ease((u - 4.6) / 1.1)) * a.sip;
          x += s * up * (narrow ? .15 : .35); y += up * (narrow ? 1.5 : 1.15); z += up * 2.1; tiltF += tip * need; tiltS -= s * tip * .28; if (u > 6.5) { a.act = 'idle'; a.next = t + 6 + random() * 8; }
        } else if (a.act === 'refill') { const u = a.at, dn = ease(u / 1.1) * (1 - ease((u - 1.9) / 1.4)); y -= dn * 3.4; if (u > 1.3 && a.beer.level() < .6) { a.beer.fill(.8); a.beer.foam = .32; a.latte?.pour(); } if (u > 3.4) { a.act = 'idle'; a.next = t + 4 + random() * 6; } }
        else if (a.act === 'cheers') { const u = a.at, inn = ease(u / 1.15) * (1 - ease((u - 1.75) / 1.3)), jab = Math.exp(-(((u - 1.25) / .13) ** 2)), wind = Math.exp(-(((u - .95) / .16) ** 2)); x += (s * .62 - bx) * inn + s * (wind * .22 - jab * .5); y += inn * (narrow ? 1.7 : 1.5); tiltS += s * (jab * .32 + inn * .1); z += inn * .3; if (u > 3.2) { a.act = 'idle'; a.next = t + 1.5 + random() * 3; } }
        a.tp.set(x, y, z); if (!a.placed) { a.placed = true; a.body.position.set(x, y - .5, z); } a.te[0] = tiltF; a.te[1] = tiltS;
      }
      const sub = max(1, Math.ceil(dt / .009)), d = dt / sub;
      for (let k = 0; k < sub; k++) { for (const a of arms) { const b = a.body, K = 150, Cc = 17; b.force.set((a.tp.x - b.position.x) * K - b.velocity.x * Cc, (a.tp.y - b.position.y) * K - b.velocity.y * Cc, (a.tp.z - b.position.z) * K - b.velocity.z * Cc);
          tmpQ.setFromEuler(new THREE.Euler(a.te[0], 0, a.te[1])); const c = new THREE.Quaternion().copy(b.quaternion).invert(); tmpQ.multiply(c); if (tmpQ.w < 0) tmpQ.set(-tmpQ.x, -tmpQ.y, -tmpQ.z, -tmpQ.w); const I = b.inertia, k2 = 230, c2 = 23; b.torque.set(I.x * (tmpQ.x * 2 * k2 - b.angularVelocity.x * c2), I.x * (tmpQ.y * 2 * k2 - b.angularVelocity.y * c2), I.x * (tmpQ.z * 2 * k2 - b.angularVelocity.z * c2)); b.invInertia.set(1 / I.x, 1 / I.x, 1 / I.x); b.updateInertiaWorld(true); }
        world.step(d); }
      for (const a of arms) {
        const b = a.body; a.rig.position.copy(b.position); a.rig.quaternion.copy(b.quaternion); a.rig.updateMatrixWorld(true);
        const v = new THREE.Vector3(b.velocity.x, b.velocity.y, b.velocity.z), ac = v.clone().sub(a.prevV).divideScalar(max(dt, .004)).clampLength(0, 85); a.prevV.copy(v); a.acc.lerp(ac, 1 - exp(-dt * 30));
        const inv = tmpQ.copy(a.rig.quaternion).invert(), geff = new THREE.Vector3(0, -G, 0).sub(a.acc).applyQuaternion(inv), spill = a.beer.step(dt, geff);
        if (a.latte) { a.latte.step(dt, geff, spill); a.latte.sync(t); a.beer.foam = .02 + min(.03, a.beer.agit * .02); }
        if (spill > .0004) { const f = Math.atan2(geff.z, geff.x), lip = new THREE.Vector3(cos(f) * RT, H + .12, sin(f) * RT).applyMatrix4(a.rig.matrixWorld); splash(lip, new THREE.Vector3(0, -1, 1), a.act === 'drink' ? 1 : 3, 1.2, a); }
        a.bm.update(t); const up = geff.clone().multiplyScalar(-1).normalize();
        if (!a.latte) a.bs.forEach((q, i) => { q.y += q.v * dt; const X = cos(q.a) * RM * .97, Zz = sin(q.a) * RM * .97, top = a.beer.sample(X, Zz); if (q.y > top) { q.y = 0; q.a = random() * 7; } const R = innerR(q.y) * 1.0; tmpM.makeScale(q.s, q.s, q.s).setPosition(cos(q.a) * R + up.x * .001, q.y + .07, sin(q.a) * R); a.bub.setMatrixAt(i, tmpM); }); a.bub.instanceMatrix.needsUpdate = true;
        /* forearm follows the wrist; elbow stays low and outside */
        const w = new THREE.Vector3(0, 0, 0), hq = a.inHand.getWorldQuaternion(new THREE.Quaternion()), hy = new THREE.Vector3(0, 1, 0).applyQuaternion(hq); w.set(a.side * .039, .066, .009).multiplyScalar(10.8); a.inHand.localToWorld(w);
        const sh = new THREE.Vector3(a.side * (view.w + .7), -view.h - 1.8, 4.2), dir = sh.clone().sub(w).normalize().lerp(hy, .52).normalize(); a.fore.position.copy(w); a.fore.quaternion.setFromUnitVectors(tmpV.set(0, 1, 0), dir);
        const el = w.clone().addScaledVector(dir, 3.3), ud = sh.clone().sub(el); a.upper.position.copy(el).addScaledVector(ud, .5); a.upper.quaternion.setFromUnitVectors(tmpV.set(0, 1, 0), ud.normalize());
      }
      for (let i = 0; i < DN; i++) { const q = drops[i]; if (q.l <= 0) continue; q.l -= dt; q.v.y -= 26 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < -view.h - .5) q.l = 0; if (q.l <= 0) { dm.setMatrixAt(i, zero); continue; } const st = min(2.2, 1 + q.v.length() * .12); tmpM.compose(q.p, tmpQ.setFromUnitVectors(tmpV.set(0, 1, 0), q.v.clone().normalize()), new THREE.Vector3(q.s, q.s * st, q.s)); dm.setMatrixAt(i, tmpM); } dm.instanceMatrix.needsUpdate = true;
      flash *= exp(-6 * dt); key.intensity = 2.7 + flash * 2.4;
    },
    nextCheers: 14,
  };
  for (const a of arms) { a.body.position.set(a.side * 2.2, -4.5, 0); a.body.angularDamping = 0; }
  return api;
}
