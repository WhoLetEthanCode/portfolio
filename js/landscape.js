/* One fixed world. The globe hangs in the middle of a round valley and the viewer orbits both together: `orbit` turns
   this whole group by the same amount as the globe, which is the same picture as moving the camera around them.
   Everything here is in the world's own frame: origin at the globe's centre, y up, ground at -G.
   Flat two-tone colour + ink outlines, the same language as the map and pins. */
import * as THREE from 'three';
const { sin, cos, PI, abs, max, min, random, floor, exp, atan2, hypot } = Math, TAU = PI * 2;
const sstep = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y = 0) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };


export const INK = '#1d0b45';
const C = { cream: '#f8e6d0', coral: '#e8705f', teal: '#3f9fa5', mustard: '#ebb450', wine: '#a83a63', leaf: '#4f9a6b', hop: '#a9c566', cola: '#4a1c1c',
  front: '#3b7377', mid: '#5f6a94', back: '#8a689f', far1: '#b06a9d', far2: '#d1829a' };
const G = 60, RIVER = 94, RG = 262;

/* materials: colours are written straight to screen, so what is typed above is what shows */
const hex3 = h => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
/* the globe's shadow, thrown away from the bottle-cap sun. The sun sits on the horizon, where a true shadow would land
   miles outside the valley, so it keeps the sun's heading but falls as if the sun stood at SUN_H degrees */
const SUN = 130, SUN_H = 29, toRoot = { value: new THREE.Matrix4() }, sunV = [Math.sin(SUN * Math.PI / 180) * Math.cos(SUN_H * Math.PI / 180), Math.sin(SUN_H * Math.PI / 180), Math.cos(SUN * Math.PI / 180) * Math.cos(SUN_H * Math.PI / 180)].map(v => v.toFixed(5));
const SHADOW = `varying vec3 wp;vec3 dim(vec3 k){vec3 L=vec3(${sunV});float q=dot(wp,L),d=length(wp-L*q),w=fwidth(d)+.12;return k*mix(vec3(1.),vec3(.60,.56,.74),step(q,0.)*(1.-smoothstep(10.-w,10.+w,d)));}`;
const flatMat = ({ color = '#ffffff', map = null, gloss = 0, sway = null, shade = .74, side = THREE.FrontSide } = {}) => new THREE.ShaderMaterial({
  side, defines: { ...(map ? { MAP: 1 } : {}), ...(sway ? { SWAY: 1 } : {}) },
  uniforms: { c: { value: new THREE.Vector3(...[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255)) }, map: { value: map }, gloss: { value: gloss }, shade: { value: shade }, t: sway || { value: 0 }, toRoot },
  vertexShader: `varying vec3 n,ic,wp;varying vec2 u;uniform float t;uniform mat4 toRoot;
  void main(){u=uv;vec4 p=vec4(position,1.);vec3 N=normal;ic=vec3(1.);
  #ifdef USE_INSTANCING
    #ifdef SWAY
      p.x+=sin(t*1.3+instanceMatrix[3].x*.25+instanceMatrix[3].z*.2)*.055*p.y*p.y;
    #endif
    p=instanceMatrix*p;N=mat3(instanceMatrix)*N;
  #endif
  #ifdef USE_INSTANCING_COLOR
    ic=instanceColor;
  #endif
    n=normalize(normalMatrix*N);wp=(toRoot*modelMatrix*p).xyz;gl_Position=projectionMatrix*modelViewMatrix*p;}`,
  fragmentShader: `${SHADOW}varying vec3 n,ic;varying vec2 u;uniform vec3 c;uniform sampler2D map;uniform float gloss,shade;
  void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec3 k=c*ic;
  #ifdef MAP
    k=texture2D(map,u).rgb;
  #endif
    float l=dot(N,normalize(vec3(-.62,.55,.56)));k*=mix(vec3(shade*.93,shade*.88,shade*1.06),vec3(1.),smoothstep(.02,.07,l));
    float g=dot(N,normalize(vec3(-.52,.1,.85)));k=mix(k,vec3(1.,.97,.92),gloss*smoothstep(.955,.965,g));
    gl_FragColor=vec4(dim(k),1.);}` });
/* outline: the back of the shape, pushed outwards by a constant width on screen */
export const inkHull = (px = 1.7) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: px * .00085 } },
  vertexShader: `uniform float w;void main(){vec4 p=vec4(position,1.);vec3 N=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;N=mat3(instanceMatrix)*N;
  #endif
    vec4 m=modelViewMatrix*p;m.xyz+=normalize(normalMatrix*N)*w*-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'void main(){gl_FragColor=vec4(.114,.043,.27,1.);}' });

/* ground shape, by compass angle and distance from the centre; angular waves are whole cycles so there is no seam */
const riverR = a => RIVER + 6 * sin(a * 3) + 3.2 * sin(a * 7 + 1);
function lift(a, r) {
  let h = sstep(140, 215, r) * (15 + 6.5 * sin(a * 5 + 1) + 3.5 * sin(a * 11 + r * .02)) - (r > 225 ? (r - 225) ** 2 / 42 : 0);
  h -= 2.6 * (1 - sstep(7.4, 11.5, abs(r - riverR(a)))); return h;
}
const place = (a, r, h = 0, v = new THREE.Vector3()) => v.set(sin(a) * r, -G + lift(a, r) + h, cos(a) * r);

export function createLandscape(scene) {
  const T = { value: 0 }, clickable = [], tickers = [], ink = inkHull(), inkFine = inkHull(1.1);
  const root = new THREE.Group(); scene.add(root);
  const inked = (m, mat = ink) => { const o = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, mat, m.count) : new THREE.Mesh(m.geometry, mat); if (m.isInstancedMesh) { o.instanceMatrix = m.instanceMatrix; o.frustumCulled = m.frustumCulled; } o.raycast = () => {}; m.add(o); return m; };
  const react = (obj, fn) => obj.traverse(o => { if (o.isMesh && o.material !== ink && o.material !== inkFine) { o.userData.react = fn; clickable.push(o); } });

  /* dusk: peach at the horizon, plum above, and stars straight overhead */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(460, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;void main(){float y=normalize(d).y;vec3 c=mix(vec3(1.,.74,.57),vec3(.93,.52,.56),smoothstep(-.03,.15,y));c=mix(c,vec3(.61,.31,.57),smoothstep(.12,.36,y));c=mix(c,vec3(.27,.15,.44),smoothstep(.32,.75,y));gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -10; root.add(sky);
  const aim = (m, az, el, d) => { m.position.set(sin(az) * cos(el) * d, sin(el) * d, cos(az) * cos(el) * d); m.lookAt(0, 0, 0); root.add(m); return m; };
  const cap = new THREE.Shape(); for (let i = 0; i <= 168; i++) { const a = i / 168 * TAU, r = 25 + sin(a * 21) * 1.1; cap[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); }
  const capG2 = new THREE.ShapeGeometry(cap), disc = (c1, c2) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: hex3(c1) }, b: { value: hex3(c2) } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform vec3 a,b;void main(){float r=length(p);vec3 c=mix(a,b,smoothstep(17.8,18.1,r)*(1.-smoothstep(19.7,20.,r)));gl_FragColor=vec4(c,1.);}' });
  /* bottle-cap sun on one side of the world, bottle-cap moon on the other */
  for (const [c1, c2, az, el, k] of [['#ffd999', '#ffc485', SUN, 2.6, 1.25], ['#f3e6f2', '#d9bfdc', -62, 3.5, 1]]) { const m = new THREE.Group(), q = new THREE.Mesh(capG2, disc(c1, c2)); q.scale.setScalar(k); m.add(q); aim(m, az * PI / 180, el * PI / 180, 400); let v = 0; react(q, () => { v = 5; }); tickers.push(dt => { q.rotation.z += v * dt; v *= exp(-1.3 * dt); }); }
  const SN = 150, stars = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 5), new THREE.MeshBasicMaterial({ color: '#ffe9cf', side: THREE.DoubleSide }), SN), SO = new THREE.Object3D(); for (let i = 0; i < SN; i++) { const y = .5 + .5 * hash(i, 3), q = Math.sqrt(1 - y * y), a = hash(i, 5) * TAU; SO.position.set(sin(a) * q * 440, y * 440, cos(a) * q * 440); SO.lookAt(0, 0, 0); SO.rotateZ(hash(i, 8) * 6); SO.scale.setScalar(.7 + 1.5 * hash(i, 9) ** 3); SO.updateMatrix(); stars.setMatrixAt(i, SO.matrix); } stars.frustumCulled = false; root.add(stars);

  /* far hills, all the way round */
  const ridge = (R, col, y, waves) => { const N = 480, p = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * TAU, t = y + waves.reduce((q, [n, h, o]) => q + h * sin(a * n + o), 0); p.push(sin(a) * R, t, cos(a) * R, sin(a) * R, -110, cos(a) * R); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); root.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: hex3(col) } }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}' }))); };
  ridge(345, C.far2, -2, [[7, 13, 0], [16, 5, 1]]); ridge(300, C.far1, -19, [[8, 9, 2], [19, 3.4, 0]]);
  const puffG = new THREE.CircleGeometry(1, 40), cloudM = flatMat({ color: '#ffd9c2', shade: 1 });
  for (let k = 0; k < 17; k++) { const hi = k > 10, c = new THREE.Group(), n = new THREE.Group(); [[-5, 0, 2.6], [-1.6, 1.5, 3.7], [2.4, .9, 3.1], [5.6, -.1, 2.2]].forEach(([x, y, r], i) => { const p = new THREE.Mesh(puffG, cloudM); p.position.set(x, y, i * .02); p.scale.setScalar(r); n.add(p); }); const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.6), cloudM); b.position.y = -1.3; n.add(b); n.scale.setScalar((hi ? 2.6 : 2) + hash(k, 5)); c.add(n); aim(c, (hi ? (k - 11) / 6 : k / 11) * TAU + hash(k) * .4, (hi ? 30 + hash(k, 3) * 26 : 9 + hash(k, 3) * 7) * PI / 180, 330); }

  /* the ground */
  const NA = 540, NR = 110, gp = [], gi = [], ga = [];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NR; j++) { const a = i / NA * TAU, q = RG * j / NR, v = place(a, q); gp.push(v.x, v.y, v.z); ga.push(a, q); }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; gi.push(a, a + 1, b, a + 1, b + 1, b); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(ga, 2)); gg.setIndex(gi); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: hex3(C.front) }, b: { value: hex3(C.mid) }, d: { value: hex3(C.back) }, e: { value: hex3('#4b8a80') } },
    vertexShader: 'varying vec2 u;varying vec3 wp;void main(){u=uv;wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${SHADOW}varying vec2 u;uniform vec3 a,b,d,e;void main(){float f=u.y;float e0=52.+4.*sin(u.x*6.)+2.*sin(u.x*13.+1.),e1=128.+8.*sin(u.x*7.)+4.*sin(u.x*15.+2.),e2=186.+9.*sin(u.x*5.+1.)+5.*sin(u.x*12.);
      float w=fwidth(f);vec3 c=mix(e,a,smoothstep(-w,w,f-e0));c=mix(c,b,smoothstep(-w,w,f-e1));c=mix(c,d,smoothstep(-w,w,f-e2));gl_FragColor=vec4(dim(c),1.);}` })); root.add(ground);
  const gh = new THREE.Mesh(gg, inkHull(1.7)); gh.raycast = () => {}; root.add(gh);

  /* cola: a river right round the valley. p = position on the surface, e = 0 middle, 1 bank */
  const colaM = flow => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: T, flow: { value: flow } }, vertexShader: 'attribute float edge;varying vec2 p;varying vec3 wp;varying float e;void main(){p=uv;e=edge;wp=position-vec3(0.,'+(G+1.5).toFixed(2)+',0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${SHADOW}varying vec2 p;varying float e;uniform float t,flow;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    void main(){vec2 q0=vec2(p.x-t*flow,p.y);float x=q0.x;vec3 c=vec3(.29,.11,.11);
      float w=p.y*.55+.35*sin(x*.21)+.22*sin(x*.47+p.y*.4);c=mix(c,vec3(.44,.17,.13),smoothstep(.62,.66,sin(w*2.2+.5*sin(x*.13+1.))));
      for(int k=0;k<2;k++){vec2 q=q0*(k==0?.5:.95)+float(k)*7.3,i=floor(q);float r=h(i+float(k));float d=length(fract(q)-.5-vec2(r-.5,h(i+5.)-.5)*.5);float R=.12+.13*h(i+2.);c=mix(c,vec3(.98,.88,.77),step(.84,r)*step(d,R)*step(R*.62,d));}
      float b=abs(e)+.03*sin(x*1.7)+.02*sin(x*3.9+1.)+.04*abs(sin(x*1.1+p.y));c=mix(c,vec3(.98,.90,.80),step(.87,b));gl_FragColor=vec4(dim(c),1.);}` });
  const strip = (N, K, fn) => { const p = [], u = [], ed = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const [x, z, ux, uy, e] = fn(i / N * TAU, j / K); p.push(x, 0, z); u.push(ux, uy); ed.push(e); if (i < N && j < K) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(ed, 1)); g.setIndex(ix); return g; };
  const river = new THREE.Mesh(strip(700, 6, (a, k) => { const s = k * 2 - 1, r = riverR(a) + s * 10.2; return [sin(a) * r, cos(a) * r, a * RIVER * .5, s * 5, s]; }), colaM(1.1)); river.position.y = -G - 1.5; root.add(river);

  /* droplets */
  const PN = 360, parts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), flatMat({ shade: .86 }), PN), P = [], M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), K = new THREE.Color(); parts.frustumCulled = false; root.add(parts);
  const setC = (i, hex) => { const v = hex3(hex); K.r = v.x; K.g = v.y; K.b = v.z; parts.setColorAt(i, K); };
  for (let i = 0; i < PN; i++) { P.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, g: 1 }); parts.setMatrixAt(i, Z); setC(i, '#ffffff'); }
  const BIG = 2.2, home = new THREE.Vector3(); let pi = 0; const burst = (pos, n, { color = [C.cream], speed = 9, up = 10, size = .3, g = 16, life = 2.4 } = {}) => { root.worldToLocal(home.copy(pos)); for (let k = 0; k < n; k++) { const i = pi = (pi + 1) % PN, q = P[i], a = random() * TAU, r = random() * speed; q.p.copy(home); q.v.set(cos(a) * r, up * (.45 + random() * .7), sin(a) * r).multiplyScalar(BIG); q.s = size * BIG * (.45 + random()); q.life = life * (.6 + random() * .5); q.g = g * BIG; setC(i, color[floor(random() * color.length)]); } parts.instanceColor.needsUpdate = true; };
  tickers.push(dt => { let any = false; for (let i = 0; i < PN; i++) { const q = P[i]; if (q.life <= 0) continue; any = true; q.life -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < -G - 6) q.life = 0; const s = q.life <= 0 ? 0 : q.s * min(1, q.life * 2.5); M.makeScale(s, s, s).setPosition(q.p); parts.setMatrixAt(i, M); } if (any) parts.instanceMatrix.needsUpdate = true; });
  river.userData.react = h => burst(h.point, 34, { color: [C.cola, '#7d352b', C.cream], up: 13, speed: 4, size: .32 }); clickable.push(river);

  /* ── props ── */
  const props = [], M1 = {}; const mat = (color, gloss = 0) => M1[color + gloss] ||= flatMat({ color, gloss });
  const stand = (g, a, q, s, sink = .3) => { place(a, q, -sink * s, g.position); g.rotation.y = a + PI; g.scale.setScalar(s); root.add(g); const o = { g, a, tick: null }; props.push(o); return o; };
  const W = new THREE.Vector3(), at = (o, y) => o.g.localToWorld(W.set(0, y, 0)).clone();
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const lathe = (p, n = 44) => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), n);

  const canG = lathe([[0, 0], [.78, 0], [.82, .03], [1, .24], [1, 2.72], [.98, 2.8], [.84, 3.02], [.84, 3.1], [.79, 3.12], [.76, 3.04], [0, 3.04]]), wrapG = new THREE.CylinderGeometry(1.006, 1.006, 2.4, 44, 1, true), tabG = new THREE.TorusGeometry(.2, .065, 8, 20), strawG = new THREE.CylinderGeometry(.11, .11, 1.5, 12), strawG2 = new THREE.CylinderGeometry(.11, .11, .62, 12), texs = {};
  const facade = (bg, tr, dr) => texs[bg + tr + dr] ||= canvasTex(1024, 392, x => { const rr = (a, b, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); };
    x.fillStyle = bg; x.fillRect(0, 0, 1024, 392); x.fillStyle = tr; x.fillRect(0, 0, 1024, 58); x.fillRect(0, 352, 1024, 40);
    const win = a => { rr(a, 128, 88, 98, [44, 44, 6, 6], '#ffe3a1'); x.beginPath(); x.moveTo(a + 44, 128); x.lineTo(a + 44, 226); x.moveTo(a, 182); x.lineTo(a + 88, 182); x.lineWidth = 6; x.stroke(); }; [330, 606, 70, 866].forEach(win);
    rr(458, 172, 108, 230, [54, 54, 0, 0], dr); x.fillStyle = '#ffe3a1'; x.beginPath(); x.arc(546, 300, 7, 0, 7); x.fill(); });
  function can(a, z, s, bg, tr, dr, k) {
    const g = new THREE.Group(), tin = mat('#d9d3e3'), wrapM = M1['w' + bg + tr + dr] ||= flatMat({ map: facade(bg, tr, dr), gloss: .28 }); g.add(inked(new THREE.Mesh(canG, tin))); const wr = new THREE.Mesh(wrapG, wrapM); wr.position.y = 1.48; wr.rotation.y = PI + (hash(k, 8) - .5) * .7; g.add(wr);
    const tab = new THREE.Group(), ring = inked(new THREE.Mesh(tabG, tin), inkFine); ring.rotation.x = PI / 2; ring.position.z = .2; tab.add(ring); tab.position.y = 3.14; g.add(tab);
    const st = new THREE.Group(), s1 = inked(new THREE.Mesh(strawG, mat(tr === C.cream ? C.coral : tr)), inkFine), s2 = inked(new THREE.Mesh(strawG2, s1.material), inkFine); s1.position.y = .4; s2.position.set(.21, 1.31, 0); s2.rotation.z = -.8; st.add(s1, s2); st.position.set(k % 2 ? .38 : -.38, 3.05, -.25); if (k % 2 === 0) st.rotation.y = PI; g.add(st);
    const o = stand(g, a, z, s); let open = 0, sq = 0; react(g, () => { open = 1.1; sq = 1; });
    o.tick = (dt, t) => { if (open > 0) { open -= dt; burst(at(o, 3.2), 3, { color: [C.cream, '#7d352b'], up: 10, speed: 3, size: .4 }); } tab.rotation.x += ((open > 0 ? -1.2 : 0) - tab.rotation.x) * min(1, dt * 14); sq *= exp(-3.5 * dt); const q = sin(t * 24) * .07 * sq; g.scale.set(s * (1 + q), s * (1 - q), s * (1 + q)); };
  }
  const bottleG = lathe([[0, 0], [.96, 0], [1.05, .12], [1.05, 3.2], [.98, 3.65], [.64, 4.4], [.41, 4.9], [.36, 6], [.43, 6.05], [.43, 6.3], [0, 6.32]]), labG = new THREE.CylinderGeometry(1.062, 1.062, 1.7, 44, 1, true), capG = new THREE.CylinderGeometry(.47, .53, .3, 21);
  const label = (bg, tr) => texs['l' + bg + tr] ||= canvasTex(1024, 256, x => { x.fillStyle = bg; x.fillRect(0, 0, 1024, 256); x.fillStyle = tr; x.fillRect(0, 0, 1024, 26); x.fillRect(0, 230, 1024, 26); x.strokeStyle = INK; x.lineWidth = 6; for (const y of [0, 256]) { x.beginPath(); x.moveTo(0, y); x.lineTo(1024, y); x.stroke(); } for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { x.fillStyle = hash(i, j + 2) > .3 ? '#ffe3a1' : tr; x.beginPath(); x.roundRect(i * 85.33 + 22, 52 + j * 82, 42, 60, 6); x.fill(); x.stroke(); } });
  function bottle(a, z, s, col, bg, tr) {
    const g = new THREE.Group(); g.add(inked(new THREE.Mesh(bottleG, mat(col, .5)))); const l = new THREE.Mesh(labG, M1['l' + bg + tr] ||= flatMat({ map: label(bg, tr), gloss: .2 })); l.position.y = 1.75; g.add(l); const c = inked(new THREE.Mesh(capG, mat(C.mustard))); c.position.y = 6.42; g.add(c);
    const o = stand(g, a, z, s); let v = 0, h = 0, wob = 0, fizz = 0; react(g, () => { if (h > 0) return; v = 9; wob = 1; fizz = .8; });
    o.tick = (dt, t) => { if (v || h > 0) { v -= 10 * dt; h += v * dt; c.rotation.x += 7 * dt; if (h <= 0) { h = v = 0; c.rotation.set(0, 0, 0); } c.position.y = 6.42 + h; } if (fizz > 0) { fizz -= dt; burst(at(o, 6.4), 3, { color: [C.cream], up: 13, speed: 3.5, size: .45 }); } wob *= exp(-2.2 * dt); g.rotation.z = sin(t * 20) * .045 * wob; };
  }
  const bract = new THREE.SphereGeometry(1, 10, 8); bract.scale(.46, .62, .2); bract.translate(0, -.42, 0); const HN = 46, O = new THREE.Object3D(), hopM = flatMat({ shade: .8, side: THREE.DoubleSide }), leafM = flatMat({ color: C.leaf, side: THREE.DoubleSide });
  const bowG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -.6, 0], [-.35, 1.2, .15], [-.1, 3, .1], [.7, 4.25, 0], [1.6, 4.35, 0], [2, 3.95, 0]].map(a => new THREE.Vector3(...a))), 36, .14, 8);
  function hop(a, z, s, k) {
    const g = new THREE.Group(), h = new THREE.InstancedMesh(bract, hopM, HN); for (let i = 0; i < HN; i++) { const f = i / HN, b = i * 2.39996, r = sin(PI * min(1, f * .86 + .13)) * .95; O.position.set(cos(b) * r, 1.45 - f * 3, sin(b) * r); O.rotation.set(0, -b + PI / 2, 0); O.rotateX(-.5 + f * .32); O.scale.setScalar(1.2 - .35 * f); O.updateMatrix(); h.setMatrixAt(i, O.matrix); const m = .9 + .16 * hash(i, k); K.setRGB(.663 * m, .773 * m, .4 * m); h.setColorAt(i, K); }
    h.computeBoundingSphere(); inked(h, inkFine); g.add(inked(new THREE.Mesh(bowG, leafM))); for (let i = 0; i < 4; i++) { const l = inked(new THREE.Mesh(bract, leafM), inkFine); l.scale.setScalar(1.6); l.position.y = .1; l.rotation.set(-2.1, i * 1.57, 0, 'YXZ'); g.add(l); }
    const piv = new THREE.Group(); piv.position.set(2, 4, 0); h.position.y = -1.9; piv.add(h); g.add(piv); const o = stand(g, a, z, s, 0); g.rotation.y += k % 2 ? PI : 0; let th = 0, w = 0, tw = 0;
    react(piv, () => { w += 3; tw += 8; burst(at(o, 3), 18, { color: [C.hop, '#c6da85'], up: 5, speed: 4, size: .3, g: 4, life: 3 }); }); o.tick = dt => { w += (-9 * sin(th) - .9 * w) * dt; th += w * dt; piv.rotation.z = th; tw *= exp(-1.2 * dt); h.rotation.y += tw * dt; };
  }

  /* small villages with open country between them */
  const sets = [
    [['can', -7, -27, 2.2], ['can', 1.5, -35, 2.7], ['bottle', 9.5, -41, 2.5], ['hop', 9, -24, 1.35]],
    [['bottle', -6, -44, 2.8], ['can', 3, -31, 2.4], ['hop', -5, -25, 1.45], ['hop', 9.5, -29, 1.2]],
    [['can', -9, -36, 2.6], ['can', -1, -26, 2], ['can', 7.5, -39, 2.8]],
    [['bottle', -1, -47, 3], ['bottle', 6.5, -40, 2.2], ['can', -8, -30, 2.3], ['hop', 3.5, -24, 1.35]]];
  const canC = [[C.cream, C.coral, C.teal], [C.coral, C.cream, C.wine], [C.teal, C.cream, C.coral], [C.mustard, C.cream, C.wine], [C.cream, C.teal, C.wine]], botC = [[C.teal, C.cream, C.coral], [C.wine, C.cream, C.mustard], [C.leaf, C.cream, C.wine]];
  let n = 0, nb = 0; const V = 13, SC = 2.35, vill = [], build = (type, a, q, s, v) => { if (type === 'can') can(a, q, s, ...canC[n % 5], n++); else if (type === 'bottle') bottle(a, q, s, ...botC[nb++ % 3]); else hop(a, q, s, n + v); };
  for (let v = 0; v < V; v++) { const a0 = (v + .5 + (hash(v, 9) - .5) * .25) / V * TAU; vill.push(a0); const flip = v % 2 ? -1 : 1; for (const [type, dx, z, s] of sets[v % 4]) { const q = 120 + (-z - 24) * 3; build(type, a0 + dx * flip * SC / q, q, s * SC, v); } }
  /* a ring of small ones, for looking down from the top of the world */
  [['can', 39, 2.7], ['hop', 48, 1.9], ['bottle', 44, 2.1], ['can', 58, 3], ['hop', 40, 1.8], ['can', 46, 2.6], ['bottle', 60, 2.4], ['can', 41, 2.8], ['hop', 55, 2], ['can', 50, 2.7], ['bottle', 42, 2], ['hop', 62, 2.1]].forEach(([type, q, s], i) => build(type, (i + hash(i, 4) * .5) / 12 * TAU, q, s, i));

  /* barley growing wild: lopsided drifts, thick in the middle, thinning to stragglers */
  const mg = (A, B) => { const g = new THREE.BufferGeometry(), a = A.toNonIndexed(), b = B.toNonIndexed(); for (const k of ['position', 'normal', 'uv']) { const x = a.attributes[k], y = b.attributes[k], m = new Float32Array(x.array.length + y.array.length); m.set(x.array); m.set(y.array, x.array.length); g.setAttribute(k, new THREE.BufferAttribute(m, x.itemSize)); } return g; };
  const stalk = new THREE.CylinderGeometry(.035, .05, 1.5, 4); stalk.translate(0, .75, 0); const ear = new THREE.SphereGeometry(.15, 6, 6); ear.scale(1, 2.7, 1); ear.translate(0, 1.75, 0); const barG = mg(stalk, ear), barM = flatMat({ color: C.mustard, sway: T });
  const drift = (k, a0, q0, wide, deep, sc, N) => { const m = new THREE.InstancedMesh(barG, barM, N), turn = (hash(k, 11) - .5) * 1.1, p1 = hash(k, 12) * 6, p2 = hash(k, 13) * 6;
    for (let i = 0; i < N; i++) { const b = hash(i, k + 1) * TAU, stray = hash(i, k + 5) > .9 ? 1.25 + hash(i, 31) * .35 : 1, f = Math.pow(hash(k + 3, i), .62) * stray * (1 + .3 * sin(b * 2 + p1) + .2 * sin(b * 3 + p2) + .1 * sin(b * 5 + p1)), u = cos(b) * f * wide, w = sin(b) * f * deep, q = q0 + u * sin(turn) + w * cos(turn), a = a0 + (u * cos(turn) - w * sin(turn)) / q0;
      place(a, q, -.2, O.position); O.rotation.set((hash(i, 21) - .5) * .3, hash(i, 22) * 6, (hash(i, 23) - .5) * .3); O.scale.setScalar(abs(q - riverR(a)) < 12.5 ? 0 : sc * (.62 + hash(i, 7) * .5 + .2 * (1 - min(1, f)))); O.updateMatrix(); m.setMatrixAt(i, O.matrix); const t = .86 + .2 * hash(i, 24); K.setRGB(t, t * (.97 + .05 * hash(i, 25)), t * .95); m.setColorAt(i, K); }
    m.computeBoundingSphere(); root.add(m); };
  vill.forEach((v, k) => { const h = n => hash(k, n); drift(k * 3, v + .16 + h(41) * .08, 119 + h(42) * 12, 13 + h(43) * 13, 6 + h(44) * 5, SC, 110 + floor(h(45) * 110)); drift(k * 3 + 1, v - .1 - h(46) * .1, 142 + h(47) * 18, 11 + h(48) * 15, 6 + h(49) * 7, SC, 90 + floor(h(50) * 120)); if (h(51) > .45) drift(k * 3 + 2, v + (h(52) - .5) * .5, 116 + h(53) * 50, 5 + h(54) * 5, 3 + h(55) * 3, SC * .9, 34); });
  for (let k = 0; k < 7; k++) drift(60 + k, (k + hash(k, 61) * .7) / 7 * TAU, 20 + hash(k, 62) * 48, 6 + hash(k, 63) * 8, 4 + hash(k, 64) * 4, 1.6, 60 + floor(hash(k, 65) * 70));


  /* a few ice cubes drifting with the current */
  const sq = new THREE.Shape([[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]].map(a => new THREE.Vector2(...a))), iceG = new THREE.ExtrudeGeometry(sq, { depth: .8, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }); iceG.center();
  const IN = 38, ice = new THREE.InstancedMesh(iceG, flatMat({ color: '#d5ecf5', shade: .82 }), IN); ice.frustumCulled = false; inked(ice, inkFine); root.add(ice);
  tickers.push((dt, t) => { for (let i = 0; i < IN; i++) { const a = (i + hash(i, 1) * .8) / IN * TAU + t * 2.2 / RIVER, q = riverR(a) + (hash(i, 2) - .5) * 10; O.position.set(sin(a) * q, -G - .9 + sin(t * 1.2 + i) * .15, cos(a) * q); O.rotation.set(.25 * sin(t * .7 + i), hash(i, 3) * 6 + a, .2 * sin(t * .9 + i * 2)); O.scale.setScalar((.9 + hash(i, 4) * .5) * 2.2); O.updateMatrix(); ice.setMatrixAt(i, O.matrix); } ice.instanceMatrix.needsUpdate = true; });

  return { clickable, burst, root,
    /* same heading as the globe, degree for degree. Up and down is eased: gentle over the inhabited latitudes so the
       horizon stays in view, then all the way over the top (ground) or underneath (sky). */
    slope: lat => .08 + 3.68 * (abs(lat) / 90) ** 3,
    orbit(lng, lat, y, dist) { const x = abs(lat) / 90; let p = lat * (.08 + .92 * x * x * x) * PI / 180; p = max(p, -Math.asin(min(1, (G - 9) / dist))); root.position.y = y; root.rotation.set(p, -lng * PI / 180, 0, 'XYZ'); root.updateMatrix(); toRoot.value.copy(root.matrix).invert(); },
    update(dt, t) { T.value = t; for (const f of tickers) f(dt, t); for (const p of props) if (p.tick) p.tick(dt, t); } };
}
