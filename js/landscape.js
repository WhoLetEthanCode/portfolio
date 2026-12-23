/* One rolling world. Everything stands on a huge drum under the globe whose axis points at the viewer, so when the
   globe turns the ground rolls the same way and villages come up over the horizon. Flat two-tone colour + ink outlines,
   the same language as the map and pins. */
import * as THREE from 'three';
const { sin, cos, PI, abs, max, min, random, floor, exp, atan2, hypot } = Math, TAU = PI * 2;
const sstep = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y = 0) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const wrapA = a => a - TAU * Math.round(a / TAU);

export const INK = '#1d0b45';
const C = { cream: '#f8e6d0', coral: '#e8705f', teal: '#3f9fa5', mustard: '#ebb450', wine: '#a83a63', leaf: '#4f9a6b', hop: '#a9c566', cola: '#4a1c1c',
  front: '#3b7377', mid: '#5f6a94', back: '#8a689f', far1: '#b06a9d', far2: '#d1829a' };
const BASE = -11.5, RW = 170;

/* materials: colours are written straight to screen, so what is typed above is what shows */
const flatMat = ({ color = '#ffffff', map = null, gloss = 0, sway = null, shade = .74, side = THREE.FrontSide } = {}) => new THREE.ShaderMaterial({
  side, defines: { ...(map ? { MAP: 1 } : {}), ...(sway ? { SWAY: 1 } : {}) },
  uniforms: { c: { value: new THREE.Vector3(...[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255)) }, map: { value: map }, gloss: { value: gloss }, shade: { value: shade }, t: sway || { value: 0 } },
  vertexShader: `varying vec3 n,ic;varying vec2 u;uniform float t;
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
    n=normalize(normalMatrix*N);gl_Position=projectionMatrix*modelViewMatrix*p;}`,
  fragmentShader: `varying vec3 n,ic;varying vec2 u;uniform vec3 c;uniform sampler2D map;uniform float gloss,shade;
  void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec3 k=c*ic;
  #ifdef MAP
    k=texture2D(map,u).rgb;
  #endif
    float l=dot(N,normalize(vec3(-.62,.55,.56)));k*=mix(vec3(shade*.93,shade*.88,shade*1.06),vec3(1.),smoothstep(.02,.07,l));
    float g=dot(N,normalize(vec3(-.52,.1,.85)));k=mix(k,vec3(1.,.97,.92),gloss*smoothstep(.955,.965,g));
    gl_FragColor=vec4(k,1.);}` });
/* outline: the back of the shape, pushed outwards by a constant width on screen */
export const inkHull = (px = 1.7) => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: px * .00085 } },
  vertexShader: `uniform float w;void main(){vec4 p=vec4(position,1.);vec3 N=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;N=mat3(instanceMatrix)*N;
  #endif
    vec4 m=modelViewMatrix*p;m.xyz+=normalize(normalMatrix*N)*w*-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'void main(){gl_FragColor=vec4(.114,.043,.27,1.);}' });

/* ground shape: every wave is a whole number of cycles, so the loop has no seam */
const riverZ = a => -8.5 + 3.0 * sin(a * 15) + 1.3 * sin(a * 28 + 1);
function lift(a, z) {
  const f = -z; let h = 12.5 * sstep(13, 62, f) - (f > 62 ? (f - 62) ** 2 / 34 : 0);
  h += sstep(18, 46, f) * (1.9 * sin(a * 15 + 1) + 1.1 * sin(a * 34 + f * .05));
  const d = abs(z - riverZ(a)); return h - 1.1 * (1 - sstep(3.3, 5.2, d));
}
const place = (a, z, h = 0, v = new THREE.Vector3()) => { const r = RW + lift(a, z) + h; return v.set(sin(a) * r, cos(a) * r, z); };

export function createLandscape(scene) {
  const T = { value: 0 }, clickable = [], tickers = [], ink = inkHull(), inkFine = inkHull(1.1);
  const drum = new THREE.Group(), tip = new THREE.Group(); tip.position.y = BASE - RW; tip.add(drum); scene.add(tip);
  const inked = (m, mat = ink) => { const o = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, mat, m.count) : new THREE.Mesh(m.geometry, mat); if (m.isInstancedMesh) { o.instanceMatrix = m.instanceMatrix; o.frustumCulled = m.frustumCulled; } o.raycast = () => {}; m.add(o); return m; };
  const react = (obj, fn) => obj.traverse(o => { if (o.isMesh && o.material !== ink && o.material !== inkFine) { o.userData.react = fn; clickable.push(o); } });

  /* dusk */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;void main(){float y=normalize(d).y;vec3 c=mix(vec3(1.,.74,.57),vec3(.93,.52,.56),smoothstep(-.02,.13,y));c=mix(c,vec3(.61,.31,.57),smoothstep(.10,.27,y));c=mix(c,vec3(.29,.16,.45),smoothstep(.24,.48,y));gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -10; scene.add(sky);
  const cap = new THREE.Shape(); for (let i = 0; i <= 168; i++) { const a = i / 168 * TAU, r = 25 + sin(a * 21) * 1.1; cap[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); }
  const sun = new THREE.Mesh(new THREE.ShapeGeometry(cap), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;void main(){float r=length(p);vec3 c=vec3(1.,.85,.6);c=mix(c,vec3(1.,.77,.52),smoothstep(17.8,18.1,r)*(1.-smoothstep(19.7,20.,r)));gl_FragColor=vec4(c,1.);}' })); sun.position.set(-104, 40, -250); scene.add(sun);
  let sunSpin = 0; react(sun, () => { sunSpin = 5; }); tickers.push(dt => { sun.rotation.z += sunSpin * dt; sunSpin *= exp(-1.3 * dt); });

  /* far hills roll too, more slowly, which is what gives the depth */
  const ridge = (R, z, col, y, k, waves) => { const s = new THREE.Shape(); for (let i = 0; i <= 720; i++) { const a = i / 720 * TAU, r = R + waves.reduce((q, [n, h, p]) => q + h * sin(a * n + p), 0); s[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r); } const g = new THREE.Group(), m = new THREE.Mesh(new THREE.ShapeGeometry(s, 1), flatMat({ color: col, shade: 1 })); g.add(m); g.position.set(0, y - R, z); scene.add(g); g.userData.k = k; return g; };
  const far = [ridge(260, -190, C.far2, 14, .075, [[14, 6, 0], [31, 2.6, 1]]), ridge(230, -130, C.far1, 4, .13, [[17, 4.4, 2], [37, 1.7, 0]])];
  const clouds = [], puffG = new THREE.CircleGeometry(1, 40), cloudM = flatMat({ color: '#ffd9c2', shade: 1 });
  for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + hash(k) * .25, c = new THREE.Group(); [[-5, 0, 2.6], [-1.6, 1.5, 3.7], [2.4, .9, 3.1], [5.6, -.1, 2.2]].forEach(([x, y, r], i) => { const p = new THREE.Mesh(puffG, cloudM); p.position.set(x, y, i * .01); p.scale.setScalar(r); c.add(p); }); const b = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.6), cloudM); b.position.y = -1.3; c.add(b); const r = 260 + 27 + hash(k, 3) * 15; c.position.set(sin(a) * r, cos(a) * r, -6); clouds.push(c); c.scale.setScalar(1.2 + hash(k, 5) * .6); far[0].add(c); }

  /* the ground */
  const NA = 900, NZ = 80, Z0 = 40, Z1 = -84, gp = [], gi = [], ga = [];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NZ; j++) { const a = i / NA * TAU, z = Z0 + (Z1 - Z0) * j / NZ, v = place(a, z); gp.push(v.x, v.y, v.z); ga.push(a, z); }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NZ; j++) { const a = i * (NZ + 1) + j, b = a + NZ + 1; gi.push(a, b, a + 1, a + 1, b, b + 1); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(ga, 2)); gg.setIndex(gi); gg.computeVertexNormals();
  const v3 = h => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  const ground = new THREE.Mesh(gg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: v3(C.front) }, b: { value: v3(C.mid) }, d: { value: v3(C.back) } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform vec3 a,b,d;void main(){float f=-u.y;float e1=20.+3.2*sin(u.x*21.)+1.4*sin(u.x*43.+2.),e2=43.+4.5*sin(u.x*13.+1.)+2.*sin(u.x*34.);
      float w1=fwidth(f-e1),w2=fwidth(f-e2);vec3 c=mix(a,b,smoothstep(-w1,w1,f-e1));c=mix(c,d,smoothstep(-w2,w2,f-e2));gl_FragColor=vec4(c,1.);}` })); drum.add(ground);
  const gh = new THREE.Mesh(gg, inkHull(1.7)); gh.raycast = () => {}; drum.add(gh);

  /* the river runs right round the world */
  const rp = [], ru = [], ri = [], RN = 1100, RC = 6; for (let i = 0; i <= RN; i++) for (let j = 0; j <= RC; j++) { const a = i / RN * TAU, s = j / RC * 2 - 1, r = RW - .62; rp.push(sin(a) * r, cos(a) * r, riverZ(a) + s * 4.7); ru.push(a * RW, s); }
  for (let i = 0; i < RN; i++) for (let j = 0; j < RC; j++) { const a = i * (RC + 1) + j, b = a + RC + 1; ri.push(a, a + 1, b, a + 1, b + 1, b); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.setIndex(ri);
  const river = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: T }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    void main(){float x=u.x-t*1.1,s=u.y;vec3 c=vec3(.29,.11,.11);
      /* broad glossy bands and round bubbles: liquid, not grain */
      float w=s*2.6+.35*sin(x*.21)+.22*sin(x*.47+s*2.);float b1=sin(w*2.2+.5*sin(x*.13+1.));c=mix(c,vec3(.44,.17,.13),smoothstep(.62,.66,b1));
      vec2 g=vec2(x*.16,(s+1.)*2.2),gi=floor(g);float gr=h(gi+9.);vec2 gd=(fract(g)-.5-vec2(gr-.5,h(gi+4.)-.5)*.3)*vec2(1.,3.6);c=mix(c,vec3(.80,.42,.27),step(.72,gr)*step(length(gd),.24));
      for(int k=0;k<2;k++){float z=k==0?.55:1.05;vec2 q=vec2(x,s*4.7)*z+float(k)*7.3,i=floor(q);float r=h(i+float(k));float d=length(fract(q)-.5-vec2(r-.5,h(i+5.)-.5)*.5);float R=.12+.13*h(i+2.);float o=step(.84,r);c=mix(c,vec3(.98,.88,.77),o*step(d,R)*step(R*.62,d));}
      float e=abs(s)+.035*sin(x*1.7)+.025*sin(x*3.9+1.);e+=.05*abs(sin(x*1.1));c=mix(c,vec3(.98,.90,.80),step(.86,e));
      gl_FragColor=vec4(c,1.);}` })); drum.add(river);

  /* droplets */
  const PN = 360, parts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), flatMat({ shade: .86 }), PN), P = [], M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), K = new THREE.Color(); parts.frustumCulled = false; scene.add(parts);
  const setC = (i, hex) => { const v = v3(hex); K.r = v.x; K.g = v.y; K.b = v.z; parts.setColorAt(i, K); };
  for (let i = 0; i < PN; i++) { P.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, g: 1 }); parts.setMatrixAt(i, Z); setC(i, '#ffffff'); }
  let pi = 0; const burst = (pos, n, { color = [C.cream], speed = 9, up = 10, size = .3, g = 16, life = 2.4 } = {}) => { for (let k = 0; k < n; k++) { const i = pi = (pi + 1) % PN, q = P[i], a = random() * TAU, r = random() * speed; q.p.copy(pos); q.v.set(cos(a) * r, up * (.45 + random() * .7), sin(a) * r); q.s = size * (.45 + random()); q.life = life * (.6 + random() * .5); q.g = g; setC(i, color[floor(random() * color.length)]); } parts.instanceColor.needsUpdate = true; };
  tickers.push(dt => { let any = false; for (let i = 0; i < PN; i++) { const q = P[i]; if (q.life <= 0) continue; any = true; q.life -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < -30) q.life = 0; const s = q.life <= 0 ? 0 : q.s * min(1, q.life * 2.5); M.makeScale(s, s, s).setPosition(q.p); parts.setMatrixAt(i, M); } if (any) parts.instanceMatrix.needsUpdate = true; });
  river.userData.react = h => burst(h.point, 34, { color: [C.cola, '#7d352b', C.cream], up: 13, speed: 4, size: .32 }); clickable.push(river);

  /* ── props ── */
  const props = [], M1 = {}; const mat = (color, gloss = 0) => M1[color + gloss] ||= flatMat({ color, gloss });
  const stand = (g, a, z, s, sink = .3) => { const p = place(a, z, -sink * s); g.position.copy(p); g.rotation.z = -a; g.scale.setScalar(s); drum.add(g); const o = { g, a, on: true, tick: null }; props.push(o); return o; };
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
    o.tick = (dt, t) => { if (v || h > 0) { v -= 10 * dt; h += v * dt; c.rotation.x += 7 * dt; if (h <= 0) { h = v = 0; c.rotation.set(0, 0, 0); } c.position.y = 6.42 + h; } if (fizz > 0) { fizz -= dt; burst(at(o, 6.4), 3, { color: [C.cream], up: 13, speed: 3.5, size: .45 }); } wob *= exp(-2.2 * dt); g.rotation.z = -o.a + sin(t * 20) * .045 * wob; };
  }
  const bract = new THREE.SphereGeometry(1, 10, 8); bract.scale(.46, .62, .2); bract.translate(0, -.42, 0); const HN = 46, O = new THREE.Object3D(), hopM = flatMat({ shade: .8, side: THREE.DoubleSide }), leafM = flatMat({ color: C.leaf, side: THREE.DoubleSide });
  const bowG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -.6, 0], [-.35, 1.2, .15], [-.1, 3, .1], [.7, 4.25, 0], [1.6, 4.35, 0], [2, 3.95, 0]].map(a => new THREE.Vector3(...a))), 36, .14, 8);
  function hop(a, z, s, k) {
    const g = new THREE.Group(), h = new THREE.InstancedMesh(bract, hopM, HN); for (let i = 0; i < HN; i++) { const f = i / HN, b = i * 2.39996, r = sin(PI * min(1, f * .86 + .13)) * .95; O.position.set(cos(b) * r, 1.45 - f * 3, sin(b) * r); O.rotation.set(0, -b + PI / 2, 0); O.rotateX(-.5 + f * .32); O.scale.setScalar(1.2 - .35 * f); O.updateMatrix(); h.setMatrixAt(i, O.matrix); const m = .9 + .16 * hash(i, k); K.setRGB(.663 * m, .773 * m, .4 * m); h.setColorAt(i, K); }
    h.computeBoundingSphere(); inked(h, inkFine); g.add(inked(new THREE.Mesh(bowG, leafM))); for (let i = 0; i < 4; i++) { const l = inked(new THREE.Mesh(bract, leafM), inkFine); l.scale.setScalar(1.6); l.position.y = .1; l.rotation.set(-2.1, i * 1.57, 0, 'YXZ'); g.add(l); }
    const piv = new THREE.Group(); piv.position.set(2, 4, 0); h.position.y = -1.9; piv.add(h); g.add(piv); g.rotation.order = 'ZYX'; const o = stand(g, a, z, s, 0); g.rotation.y = k % 2 ? PI : 0; let th = 0, w = 0, tw = 0;
    react(piv, () => { w += 3; tw += 8; burst(at(o, 3), 18, { color: [C.hop, '#c6da85'], up: 5, speed: 4, size: .3, g: 4, life: 3 }); }); o.tick = dt => { w += (-9 * sin(th) - .9 * w) * dt; th += w * dt; piv.rotation.z = th; tw *= exp(-1.2 * dt); h.rotation.y += tw * dt; };
  }

  /* small villages with open country between them */
  const sets = [
    [['can', -7, -27, 2.2], ['can', 1.5, -35, 2.7], ['bottle', 9.5, -41, 2.5], ['hop', 9, -24, 1.35]],
    [['bottle', -6, -44, 2.8], ['can', 3, -31, 2.4], ['hop', -5, -25, 1.45], ['hop', 9.5, -29, 1.2]],
    [['can', -9, -36, 2.6], ['can', -1, -26, 2], ['can', 7.5, -39, 2.8]],
    [['bottle', -1, -47, 3], ['bottle', 6.5, -40, 2.2], ['can', -8, -30, 2.3], ['hop', 3.5, -24, 1.35]]];
  const canC = [[C.cream, C.coral, C.teal], [C.coral, C.cream, C.wine], [C.teal, C.cream, C.coral], [C.mustard, C.cream, C.wine], [C.cream, C.teal, C.wine]], botC = [[C.teal, C.cream, C.coral], [C.wine, C.cream, C.mustard], [C.leaf, C.cream, C.wine]];
  let n = 0, nb = 0; const V = 26, vill = []; for (let v = 0; v < V; v++) { const a0 = (v + .5 + (hash(v, 9) - .5) * .22) / V * TAU; vill.push(a0); const flip = v % 2 ? -1 : 1; for (const [type, dx, z, s] of sets[v % 4]) { const a = a0 + dx * flip / RW; if (type === 'can') can(a, z, s, ...canC[n % 5], n++); else if (type === 'bottle') bottle(a, z, s, ...botC[nb++ % 3]); else hop(a, z, s, n + v); } }

  /* barley in neat patches */
  const mg = (A, B) => { const g = new THREE.BufferGeometry(), a = A.toNonIndexed(), b = B.toNonIndexed(); for (const k of ['position', 'normal', 'uv']) { const x = a.attributes[k], y = b.attributes[k], m = new Float32Array(x.array.length + y.array.length); m.set(x.array); m.set(y.array, x.array.length); g.setAttribute(k, new THREE.BufferAttribute(m, x.itemSize)); } return g; };
  const stalk = new THREE.CylinderGeometry(.035, .05, 1.5, 4); stalk.translate(0, .75, 0); const ear = new THREE.SphereGeometry(.15, 6, 6); ear.scale(1, 2.7, 1); ear.translate(0, 1.75, 0); const barG = mg(stalk, ear), barM = flatMat({ color: C.mustard, sway: T });
  for (let k = 0; k < V * 2; k++) { const v = k >> 1, a0 = (v + (k % 2 ? .02 : .3)) / V * TAU + (k % 2 ? vill[v] - v / V * TAU - .5 / V * TAU + .16 : 0), z0 = k % 2 ? -21 : -33, N = 150, m = new THREE.InstancedMesh(barG, barM, N); for (let i = 0; i < N; i++) { const col = i % 25, row = floor(i / 25), a = a0 + (col - 12 + (hash(i, k) - .5) * .5) * .52 / RW, z = z0 - row * 1.15 + (hash(k, i) - .5) * .4; place(a, z, -.1, O.position); O.rotation.set(0, 0, -a); O.scale.setScalar(.85 + hash(i, 7) * .3); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.computeBoundingSphere(); drum.add(m); props.push({ g: m, a: a0, on: true }); }

  /* a few ice cubes drifting with the current */
  const sq = new THREE.Shape([[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]].map(a => new THREE.Vector2(...a))), iceG = new THREE.ExtrudeGeometry(sq, { depth: .8, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }); iceG.center();
  const IN = 70, ice = new THREE.InstancedMesh(iceG, flatMat({ color: '#d5ecf5', shade: .82 }), IN); ice.frustumCulled = false; inked(ice, inkFine); drum.add(ice);
  tickers.push((dt, t) => { for (let i = 0; i < IN; i++) { const a = (i + hash(i, 1) * .8) / IN * TAU + t * 1.1 / RW, r = RW - .35 + sin(t * 1.2 + i) * .08; O.position.set(sin(a) * r, cos(a) * r, riverZ(a) + (hash(i, 2) - .5) * 5); O.rotation.set(.25 * sin(t * .7 + i), hash(i, 3) * 6, -a + .2 * sin(t * .9 + i * 2)); O.scale.setScalar(.9 + hash(i, 4) * .5); O.updateMatrix(); ice.setMatrixAt(i, O.matrix); } ice.instanceMatrix.needsUpdate = true; });

  return { clickable, burst,
    /* lng is the globe's running longitude; ratio is how far the ground turns for each degree of globe */
    roll(lng, lat, ratio = 1 / 3) { const a = lng * PI / 180 * ratio; drum.rotation.z = a; tip.rotation.x = lat * .0005; for (const f of far) f.rotation.z = a * f.userData.k * 3; for (const c of clouds) c.rotation.z = -far[0].rotation.z; for (const p of props) { p.on = abs(wrapA(p.a - a)) < .62; p.g.visible = p.on; } },
    update(dt, t) { T.value = t; for (const f of tickers) f(dt, t); for (const p of props) if (p.on && p.tick) p.tick(dt, t); } };
}
