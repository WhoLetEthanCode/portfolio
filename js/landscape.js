import * as THREE from 'three';
const { sin, cos, PI, abs, max, min, hypot, random, floor } = Math;
const lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const vnoise = (x, y) => { const i = floor(x), j = floor(y), u = sstep(0, 1, x - i), v = sstep(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, y) => .5 * vnoise(x, y) + .27 * vnoise(x * 2.1 + 7, y * 2.1) + .15 * vnoise(x * 4.3, y * 4.3 + 3) + .08 * vnoise(x * 9, y * 9);

export const GLSL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+11.;a*=.5;}return s;}`;
const HORIZON = '#ff9a4d';

const riverX = z => sin(z * .042 + .6) * 13 + sin(z * .017) * 10;
const GROUND = -11;
function height(x, z) {
  const d = abs(x - riverX(z)), far = sstep(-35, -150, z);
  let h = sstep(5, 26, d) * (2.5 + 9 * fbm(x * .035 + 5, z * .035));
  h += sstep(18, 80, d) * far * 34 * Math.pow(fbm(x * .02 + 2, z * .022 + 9), 1.25) * 1.7;
  h += sstep(3.2, 6, d) * .9;
  return GROUND + h - (1 - sstep(2, 5.5, d)) * 1.4;
}

export function createLandscape(scene) {
  const U = { t: { value: 0 } }, group = new THREE.Group(); scene.add(group);
  const clickable = [], tickers = [];
  const react = (obj, fn) => { obj.traverse(o => { if (o.isMesh) { o.userData.react = fn; clickable.push(o); } }); };

  /* sky: thick swirling brush strokes and a bottle-cap sun */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: `varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;uniform float t;${GLSL_NOISE}
    void main(){vec3 n=normalize(d);vec2 q=vec2(atan(n.x,-n.z)*2.2,n.y*3.4);
      float a=fbm(q*1.6+vec2(t*.012,0.)),b=fbm(q*1.6+vec2(5.2,1.3)-t*.01);
      vec2 w=q+1.25*vec2(a-.5,b-.5);float f=fbm(w*vec2(2.2,5.5));
      float stroke=vn(vec2(w.x*7.+f*5.,w.y*46.));
      float y=n.y*1.55+(f-.5)*.34;
      vec3 c=mix(vec3(1.,.68,.25),vec3(1.,.42,.33),smoothstep(-.08,.13,y));
      c=mix(c,vec3(.90,.16,.52),smoothstep(.10,.34,y));c=mix(c,vec3(.45,.12,.68),smoothstep(.30,.62,y));c=mix(c,vec3(.13,.07,.42),smoothstep(.58,1.05,y));
      c+=(stroke-.5)*.11+(smoothstep(.55,.75,f)*vec3(.16,.09,.05));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`.replace('gl_FragColor=vec4(c,1.)', 'gl_FragColor=vec4(pow(c,vec3(2.2)),1.)'),
  }));
  sky.renderOrder = -10; group.add(sky);

  const capShape = new THREE.Shape(); for (let i = 0; i <= 168; i++) { const a = i / 168 * PI * 2, r = 25 + sin(a * 21) * 1.3; capShape[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); }
  const sun = new THREE.Group();
  sun.add(new THREE.Mesh(new THREE.ExtrudeGeometry(capShape, { depth: 3, bevelSize: 1.4, bevelThickness: 2, bevelSegments: 3 }), new THREE.MeshBasicMaterial({ color: '#ffd85a', fog: false })));
  const ringM = new THREE.Mesh(new THREE.RingGeometry(17.5, 19.5, 64), new THREE.MeshBasicMaterial({ color: '#ff8a2b', fog: false })); ringM.position.z = 5.6; sun.add(ringM);
  sun.position.set(-88, 34, -230); sun.lookAt(0, 5, 44); group.add(sun);
  let sunSpin = 0; react(sun, () => { sunSpin = 9; }); tickers.push(dt => { sun.rotateZ((.03 + sunSpin) * dt); sunSpin *= Math.exp(-1.4 * dt); });

  /* painted terrain */
  const tg = new THREE.PlaneGeometry(420, 250, 210, 170); tg.rotateX(-PI / 2); tg.translate(0, 0, -85);
  { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); tg.computeVertexNormals(); }
  const terrain = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `varying vec3 p,n;varying float e;void main(){p=position;n=normal;vec4 m=modelViewMatrix*vec4(position,1.);e=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 p,n;varying float e;${GLSL_NOISE}
    void main(){float f=fbm(p.xz*.09),g=vn(p.xz*vec2(.5,1.6));float y=p.y+11.+(f-.5)*5.;
      vec3 c=mix(vec3(.98,.70,.20),vec3(.99,.47,.22),smoothstep(1.,4.,y));
      c=mix(c,vec3(.13,.66,.56),smoothstep(3.6,5.4,y));c=mix(c,vec3(.10,.42,.62),smoothstep(7.,10.5,y));
      c=mix(c,vec3(.46,.20,.66),smoothstep(11.,17.,y));c=mix(c,vec3(.88,.28,.58),smoothstep(18.,25.,y));c=mix(c,vec3(1.,.95,.86),smoothstep(26.,28.5,y));
      float band=abs(fract(y*.55)-.5);c*=1.-.22*smoothstep(.09,.02,band);
      float l=dot(normalize(n),normalize(vec3(-.55,.62,-.1)));l=floor((l*.5+.5)*5.+g*.9)/5.;
      c*=mix(vec3(.50,.36,.80),vec3(1.12,1.04,.94),clamp(l,0.,1.));c+=(g-.5)*.07;
      c=mix(c,vec3(1.,.55,.36),smoothstep(70.,250.,e)*.78);
      gl_FragColor=vec4(pow(max(c,0.),vec3(2.2)),1.);
      #include <colorspace_fragment>
    }` }));
  group.add(terrain);

  /* river of cola */
  const rv = [], ri = [], ru = [], RS = 170, RC = 10;
  for (let i = 0; i <= RS; i++) for (let j = 0; j <= RC; j++) { const z = 40 - i / RS * 230, s = j / RC * 2 - 1; rv.push(riverX(z) + s * 6.2, 0, z); ru.push(s, z); }
  for (let i = 0; i < RS; i++) for (let j = 0; j < RC; j++) { const a = i * (RC + 1) + j, b = a + RC + 1; ri.push(a, a + 1, b, a + 1, b + 1, b); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.setIndex(ri);
  const river = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `varying vec2 u;varying float e;uniform float t;void main(){u=uv;vec3 p=position;p.y+=sin(p.z*.6+t*1.6)*.10+sin(p.x*1.1-t*1.2+p.z*.3)*.08;vec4 m=modelViewMatrix*vec4(p,1.);e=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 u;varying float e;uniform float t;${GLSL_NOISE}
    void main(){vec2 q=vec2(u.x*3.,u.y*.35-t*.55);float a=fbm(q+fbm(q*1.7)*1.4);
      vec3 c=mix(vec3(.24,.065,.045),vec3(.50,.17,.08),smoothstep(.3,.72,a));c=mix(c,vec3(.93,.48,.24),smoothstep(.60,.66,a)*(1.-smoothstep(.66,.72,a))*.75);
      vec2 fz=vec2(u.x*7.,u.y*1.15-t*1.8),fi=floor(fz);float r1=h21(fi);float fd=length(fract(fz)-.5-vec2(r1-.5,h21(fi+7.)-.5)*.5);c+=vec3(.95,.72,.55)*step(.6,r1)*smoothstep(.23,.19,fd)*(.35+.65*smoothstep(.08,.19,fd))*(.5+.5*sin(t*3.+r1*40.));
      float bank=abs(u.x)+(vn(vec2(u.y*.8-t*.3,u.x*2.))-.5)*.34;
      float bub=vn(vec2(u.x*22.,u.y*3.2-t*1.6));float foam=smoothstep(.70,.76,bank+bub*.16)+smoothstep(.80,.83,a+bub*.12);
      c=mix(c,vec3(1.,.88,.74)-(.14*bub),clamp(foam,0.,1.));c=mix(c,vec3(1.,.55,.36),smoothstep(70.,250.,e)*.7);
      gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
      #include <colorspace_fragment>
    }` }));
  river.position.y = GROUND + .25; group.add(river);

  /* shared droplet / foam / petal particles with real ballistics */
  const PN = 420, parts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .25 }), PN), P = [];
  parts.frustumCulled = false; group.add(parts);
  const M = new THREE.Matrix4(), Z0 = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
  for (let i = 0; i < PN; i++) { P.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, g: 1 }); parts.setMatrixAt(i, Z0); parts.setColorAt(i, C.set('#fff')); }
  let pi = 0;
  const burst = (pos, n, { color = ['#fff6e0'], speed = 9, up = 10, size = .3, g = 16, life = 2.4 } = {}) => {
    for (let k = 0; k < n; k++) { const i = pi = (pi + 1) % PN, q = P[i], a = random() * PI * 2, r = random() * speed;
      q.p.copy(pos); q.v.set(cos(a) * r, up * (.45 + random() * .7), sin(a) * r); q.s = size * (.4 + random()); q.life = life * (.6 + random() * .5); q.g = g; parts.setColorAt(i, C.set(color[floor(random() * color.length)])); }
    parts.instanceColor.needsUpdate = true; };
  tickers.push(dt => { for (let i = 0; i < PN; i++) { const q = P[i]; if (q.life <= 0) continue; q.life -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt);
    if (q.p.y < GROUND) q.life = 0; const s = q.life <= 0 ? 0 : q.s * min(1, q.life * 2.5); M.makeScale(s, s, s).setPosition(q.p); parts.setMatrixAt(i, M); } parts.instanceMatrix.needsUpdate = true; });

  river.userData.react = hit => burst(hit.point, 46, { color: ['#4a1a10', '#7a2f1c', '#ffe6cf'], up: 15, speed: 5, size: .34 }); clickable.push(river);

  /* ice cubes riding the current */
  const sq = new THREE.Shape([[-.36, -.36], [.36, -.36], [.36, .36], [-.36, .36]].map(a => new THREE.Vector2(...a))), iceG = new THREE.ExtrudeGeometry(sq, { depth: .72, bevelSize: .14, bevelThickness: .14, bevelSegments: 4 }); iceG.center();
  const IN = 34, ice = new THREE.InstancedMesh(iceG, new THREE.MeshPhysicalMaterial({ color: '#d8f3ff', roughness: .08, clearcoat: 1, transparent: true, opacity: .8, emissive: '#8fdcff', emissiveIntensity: .42 }), IN), IO = new THREE.Object3D(); ice.frustumCulled = false; group.add(ice);
  const cubes = Array.from({ length: IN }, (_, i) => ({ z: -75 + i * 115 / IN, s: (hash(i, 2) - .5) * 1.25, k: 1 + hash(i, 4) * .7, a: hash(i, 6) * 6 }));
  tickers.push((dt, t) => { cubes.forEach((c, i) => { c.z += dt * 1.57; if (c.z > 40) c.z -= 115; IO.position.set(riverX(c.z) + c.s * 6.2, GROUND + .5 + sin(t * 1.4 + c.a) * .12, c.z); IO.rotation.set(sin(t * .8 + c.a) * .2 + c.a, c.a + t * .15, sin(t + c.a) * .2); IO.scale.setScalar(c.k); IO.updateMatrix(); ice.setMatrixAt(i, IO.matrix); }); ice.instanceMatrix.needsUpdate = true; });

  /* can houses: click one and it cracks open */
  const canG = new THREE.CylinderGeometry(1, 1, 2.5, 48, 1, true), tin = new THREE.MeshStandardMaterial({ color: '#e4eaf2', metalness: .7, roughness: .28 }), dark = new THREE.MeshStandardMaterial({ color: '#241046' });
  const shoulder = new THREE.LatheGeometry([[1, 0], [.99, .06], [.84, .3], [.84, .38], [.79, .4], [.77, .33], [0, .33]].map(a => new THREE.Vector2(...a)), 48), foot = new THREE.LatheGeometry([[.76, 0], [.8, .02], [1, .22]].map(a => new THREE.Vector2(...a)), 48), tabG = new THREE.TorusGeometry(.2, .06, 8, 24);
  const facade = (bgc, ac, dc, k) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 408; const x = c.getContext('2d'), rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
    x.fillStyle = bgc; x.fillRect(0, 0, 1024, 408); x.fillStyle = ac; x.fillRect(0, 0, 1024, 26); x.fillRect(0, 382, 1024, 26);
    if (k % 3 === 0) { x.beginPath(); x.moveTo(0, 215); for (let i = 0; i <= 1024; i += 8) x.lineTo(i, 200 + sin(i / 1024 * PI * 4) * 26); for (let i = 1024; i >= 0; i -= 8) x.lineTo(i, 250 + sin(i / 1024 * PI * 4) * 26); x.fill(); } else if (k % 3 === 1) for (let i = 0; i < 1024; i += 64) x.fillRect(i, 0, 22, 408); else for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(hash(i, k) * 1024, 40 + hash(k, i) * 330, 9 + hash(i, i) * 16, 0, 7); x.fill(); }
    const win = (a, b) => { x.fillStyle = '#fff'; rr(a - 9, b - 9, 92, 92, 14); x.fillStyle = '#ffe27a'; rr(a, b, 74, 74, 8); x.fillStyle = '#fff'; x.fillRect(a + 33, b, 8, 74); x.fillRect(a, b + 33, 74, 8); x.fillStyle = dc; rr(a - 13, b + 84, 100, 15, 5); };
    for (const o of [0, 1]) { const m = 512 * (o ? 0 : 1); win(m - 185 + (o ? 1024 : 0), 78); win(m + 112, 78); win(m - 185 + (o ? 1024 : 0), 232); win(m + 112, 232); }
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(449, 176, 126, 232, [63, 63, 0, 0]); x.fill(); x.fillStyle = dc; x.beginPath(); x.roundRect(461, 188, 102, 220, [51, 51, 0, 0]); x.fill(); x.fillStyle = '#ffe27a'; x.beginPath(); x.arc(512, 240, 24, 0, 7); x.fill(); x.beginPath(); x.arc(546, 316, 7, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.offset.x = .5; t.anisotropy = 8; return t; };
  [[-24, -17, 2, '#e8263f', '#fff4dc', '#1a4fc4'], [-31, -39, 2.5, '#fff4dc', '#1a8f6a', '#e8263f'], [-49, -20, 2.4, '#19b5c9', '#fff4dc', '#7a1fa2'], [-52, -60, 3.1, '#ffc21a', '#e8263f', '#1a4fc4'], [-37, -68, 3, '#1a4fc4', '#fff4dc', '#e8263f'], [-68, -52, 3.2, '#fff4dc', '#e8263f', '#12806a'], [24, -18, 2, '#fff4dc', '#1a4fc4', '#e8263f'], [43, -16, 2.3, '#e8263f', '#ffc21a', '#12806a'], [52, -26, 2.5, '#5cc94a', '#fff4dc', '#7a1fa2'], [40, -43, 2.6, '#ffc21a', '#fff4dc', '#d6246e'], [20, -45, 2.3, '#7a1fa2', '#ffc21a', '#19b5c9'], [58, -64, 3.4, '#19b5c9', '#1a4fc4', '#e8263f'], [38, -76, 3.4, '#e8263f', '#fff4dc', '#1a4fc4'], [72, -48, 3.2, '#fff4dc', '#d6246e', '#1a4fc4'], [33, -7, 1.6, '#19b5c9', '#ffc21a', '#e8263f'], [-34, -5, 1.6, '#ffc21a', '#1a4fc4', '#d6246e']].forEach(([x, z, s, a, b, c], k) => {
    const g = new THREE.Group(), y = height(x, z) - .35 * s, body = new THREE.Mesh(canG, new THREE.MeshPhysicalMaterial({ map: facade(a, b, c, k), roughness: .32, metalness: .15, clearcoat: .7 })); body.position.y = 1.47;
    const top = new THREE.Mesh(shoulder, tin), ft = new THREE.Mesh(foot, tin), tab = new THREE.Group(), ring = new THREE.Mesh(tabG, tin); top.position.y = 2.72; ring.rotation.x = PI / 2; ring.scale.set(1, 1.5, 1); ring.position.z = .22; tab.add(ring); tab.position.y = 3.1;
    const straw = new THREE.Group(), s1 = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, 1.5, 14), new THREE.MeshStandardMaterial({ color: b, roughness: .5 })), s2 = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .6, 14), s1.material); s1.position.y = .4; s2.position.set(.2, 1.3, 0); s2.rotation.z = -.8; straw.add(s1, s2); straw.position.set(k % 2 ? .4 : -.4, 3.05, -.25); if (k % 2 === 0) straw.rotation.y = PI;
    g.add(body, top, ft, tab, straw); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = Math.atan2(-x, 44 - z) + (hash(k, 8) - .5) * .5; group.add(g);
    let open = 0, sq2 = 0, puff = hash(k, 2) * 3; const P0 = new THREE.Vector3(x, y + 3.3 * s, z), PS = new THREE.Vector3();
    react(g, () => { open = 1.3; sq2 = 1; });
    tickers.push((dt, t) => { if (open > 0) { open -= dt; burst(P0, 3, { color: ['#fff6ea', '#7a2f1c', '#ffd9b8'], up: 11, speed: 3.5, size: .42 }); } tab.rotation.x += ((open > 0 ? -1.2 : 0) - tab.rotation.x) * min(1, dt * 14); sq2 *= Math.exp(-3.5 * dt); g.scale.set(s * (1 + sin(t * 24) * .06 * sq2), s * (1 - sin(t * 24) * .08 * sq2), s);
      puff -= dt; if (puff < 0) { puff = 1.1 + hash(k, floor(t)); s2.getWorldPosition(PS); PS.y += .3 * s; burst(PS, 1, { color: ['#ffffff'], up: 2.2, speed: .3, size: .3 * s * .5, g: -.6, life: 3 }); } });
  });

  /* bottle skyscrapers: click to pop the cap */
  const prof = [[0, 0], [1, 0], [1.06, .1], [1.06, 3.3], [.98, 3.75], [.62, 4.5], [.4, 5], [.36, 6.1], [.42, 6.14], [.42, 6.32], [.34, 6.34]].map(a => new THREE.Vector2(...a));
  const bottleG = new THREE.LatheGeometry(prof, 36), labelG = new THREE.CylinderGeometry(1.075, 1.075, 1.7, 36, 1, true);
  const winTex = (bg, fg) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = fg; x.fillRect(0, 8, 512, 6); x.fillRect(0, 114, 512, 6);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { x.fillStyle = hash(i * 3 + bg.length, j + i) > .35 ? '#ffe27a' : fg; x.fillRect(i * 32 + 9, 26 + j * 29, 14, 18); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const capG = new THREE.CylinderGeometry(.46, .52, .26, 21);
  [[-34, -26, 3, '#0f8f5f', '#ff3d81', '#1d0b45'], [-43, -44, 3.9, '#b5521b', '#fff4dc', '#d6246e'], [-27, -52, 2.7, '#1a6fd1', '#ffd02e', '#1d0b45'], [35, -30, 3.5, '#a3420f', '#19c7d8', '#1d0b45'], [47, -50, 4.4, '#12806a', '#ffb21a', '#7a1fa2'], [29, -60, 3, '#c22a62', '#fff4dc', '#1a6fd1'], [61, -34, 3, '#2856c9', '#ff7a3d', '#1d0b45'], [-60, -34, 3.2, '#8f2fb8', '#a8f03c', '#1d0b45']].forEach(([x, z, s, col, lb, lf]) => {
    const b = new THREE.Group(), y = height(x, z) - .6;
    b.add(new THREE.Mesh(bottleG, new THREE.MeshPhysicalMaterial({ color: col, roughness: .12, clearcoat: 1, emissive: col, emissiveIntensity: .28 })));
    const lab = new THREE.Mesh(labelG, new THREE.MeshStandardMaterial({ map: winTex(lb, lf), roughness: .7 })); lab.position.y = 1.75; b.add(lab);
    const cap = new THREE.Mesh(capG, new THREE.MeshStandardMaterial({ color: '#ffd85a', metalness: .5, roughness: .3 })); cap.position.y = 6.42; b.add(cap);
    b.scale.setScalar(s); b.position.set(x, y, z); group.add(b);
    let v = 0, h = 0, wob = 0, spin = 0, fizz = 0;
    react(b, () => { if (h > 0) return; v = 9; wob = 1; spin = 7; fizz = .9; });
    tickers.push((dt, t) => { if (v || h > 0) { v -= 9.5 * dt; h += v * dt; if (h <= 0) { h = 0; v = 0; cap.rotation.set(0, 0, 0); } cap.position.y = 6.42 + h; cap.rotation.x += spin * dt * (h > 0); }
      if (fizz > 0) { fizz -= dt; burst(new THREE.Vector3(x, y + 6.4 * s, z), 4, { color: ['#fff6e0', '#ffffff', '#ffe2a0'], up: 14, speed: 4, size: .5 }); }
      wob *= Math.exp(-2 * dt); b.rotation.z = sin(t * 22) * .05 * wob; });
  });

  /* giant hop cones growing from the ground */
  const bract = new THREE.SphereGeometry(1, 10, 8); bract.scale(.42, .62, .16); bract.translate(0, -.42, 0);
  const N = 74, hopM = new THREE.MeshStandardMaterial({ roughness: .75, side: THREE.DoubleSide }), O = new THREE.Object3D();
  const ropeM = new THREE.MeshStandardMaterial({ color: '#7a3b2e', roughness: .9 }), leafM = new THREE.MeshStandardMaterial({ color: '#17a673', roughness: .8, side: THREE.DoubleSide });
  [[-19, 2, 2.0], [-27, -8, 2.5], [20, 0, 2.1], [28, -10, 2.7], [-15, -22, 1.9], [15, -26, 2.0], [39, 0, 2.2], [-40, -4, 2.4]].forEach(([x, z, s], k) => {
    const y = height(x, z), g = new THREE.Group(), hop = new THREE.InstancedMesh(bract, hopM, N);
    for (let i = 0; i < N; i++) { const f = i / N, a = i * 2.39996, r = sin(PI * min(1, f * .86 + .13)) * .92; O.position.set(cos(a) * r, 1.45 - f * 3, sin(a) * r); O.rotation.set(0, -a + PI / 2, 0); O.rotateX(-.5 + f * .32); O.scale.setScalar(1 - .35 * f); O.updateMatrix(); hop.setMatrixAt(i, O.matrix); hop.setColorAt(i, C.setHSL(.24 + .06 * hash(i, k), .72, .42 + .2 * hash(k, i))); }
    /* a bine sprouting straight from the soil and bowing under the cone */
    const bow = new THREE.CatmullRomCurve3([[0, -.6, 0], [-.35, 1.2, .15], [-.1, 3, .1], [.7, 4.25, 0], [1.6, 4.35, 0], [2, 3.95, 0]].map(a => new THREE.Vector3(...a)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(bow, 50, .13, 8), leafM));
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(bract, leafM); l.scale.setScalar(1.7); l.position.y = .1; l.rotation.set(-2.1, i * 1.257, 0, 'YXZ'); g.add(l); }
    const piv = new THREE.Group(); piv.position.set(2, 4, 0); hop.position.y = -1.9; hop.computeBoundingSphere(); piv.add(hop); g.add(piv);
    g.position.set(x, y, z); g.scale.setScalar(s * .62); g.rotation.y = hash(k, 3) * 2 - (x > 0 ? PI : 0) * .8; group.add(g);
    let th = 0, w = 0, tw = 0; const wp = new THREE.Vector3();
    react(piv, () => { w += 3.4; tw += 9; hop.getWorldPosition(wp); burst(wp, 26, { color: ['#a8d93c', '#7fc241', '#d8ef6a'], up: 5, speed: 5, size: .3, g: 4, life: 3.4 }); });
    tickers.push((dt, t) => { w += (-9 * sin(th) - .7 * w + sin(t * .9 + k) * .16) * dt; th += w * dt; piv.rotation.z = th; tw *= Math.exp(-1.1 * dt); hop.rotation.y += tw * dt; });
  });

  /* barley, bending in the wind */
  const stalk = new THREE.CylinderGeometry(.02, .035, 1.5, 4); stalk.translate(0, .75, 0); const ear = new THREE.SphereGeometry(.13, 6, 6); ear.scale(1, 3, 1); ear.translate(0, 1.8, 0);
  const bg = new THREE.BufferGeometry(); { const a = stalk.toNonIndexed(), b = ear.toNonIndexed(); for (const k of ['position', 'normal']) { const x = a.attributes[k].array, y = b.attributes[k].array, m = new Float32Array(x.length + y.length); m.set(x); m.set(y, x.length); bg.setAttribute(k, new THREE.BufferAttribute(m, 3)); } }
  const bm = new THREE.MeshStandardMaterial({ roughness: .8 });
  bm.onBeforeCompile = s => { s.uniforms.t = U.t; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    {vec3 o=vec3(instanceMatrix[3]);float w=sin(t*1.7+o.x*.35+o.z*.22)+.4*sin(t*3.9+o.x);transformed.x+=w*.16*position.y*position.y*.4;}`); };
  const BN = 3600, barley = new THREE.InstancedMesh(bg, bm, BN); let bi = 0;
  for (let tries = 0; bi < BN && tries < 60000; tries++) { const x = (random() - .5) * 120, z = 20 - random() * 64; if (abs(x - riverX(z)) < 8.5 || (z > 8 && random() < .55) || vnoise(x * .11 + 3, z * .11) < .46) continue; O.position.set(x, height(x, z) - .1, z); O.rotation.set(0, random() * 6, 0); { const k = z > 6 ? .5 : .75; O.scale.set(k * .62, k * (.75 + random() * .5), k * .62); } O.updateMatrix(); barley.setMatrixAt(bi, O.matrix); barley.setColorAt(bi++, C.setHSL(.09 + random() * .045, .95, .5 + random() * .14)); }
  barley.count = bi; barley.frustumCulled = false; group.add(barley);

  /* foam clouds: click to make them rain soda */
  const puff = new THREE.IcosahedronGeometry(1, 3), cloudM = new THREE.MeshStandardMaterial({ color: '#fff1dd', roughness: 1, emissive: '#ff8fb4', emissiveIntensity: .24 });
  for (let k = 0; k < 9; k++) {
    const n = 11, c = new THREE.InstancedMesh(puff, cloudM, n), side = k % 2 ? 1 : -1;
    for (let i = 0; i < n; i++) { const f = i / (n - 1) * 2 - 1; O.position.set(f * 5.4, (1 - f * f) * 1.5 + hash(i, k) * .9, (hash(k, i) - .5) * 2.6); O.rotation.set(0, 0, 0); O.scale.setScalar(1.1 + (1 - f * f) * 1.5 + hash(i, k + 4) * .5); O.scale.y *= .84; O.updateMatrix(); c.setMatrixAt(i, O.matrix); }
    const z = -14 - hash(k, 1) * 60, sp = .5 + hash(k, 5) * .7, R = 62; c.position.set(side * (18 + hash(k, 2) * 40), 12 + hash(k, 7) * 20, z); c.scale.setScalar(.85 + hash(k, 9) * .7); c.computeBoundingSphere(); group.add(c);
    let rain = 0, sq = 0; react(c, () => { rain = 2.2; sq = 1; }); const base = c.scale.x, v = new THREE.Vector3();
    tickers.push((dt, t) => { c.position.x += sp * dt; if (c.position.x > R) c.position.x = -R; sq *= Math.exp(-2.5 * dt); c.scale.set(base * (1 + .16 * sin(t * 13) * sq), base * (1 - .16 * sin(t * 13) * sq), base);
      if (rain > 0) { rain -= dt; for (let i = 0; i < 3; i++) burst(v.set(c.position.x + (random() - .5) * 10 * base, c.position.y - 1, c.position.z), 1, { color: ['#4a1a10', '#8a3a22'], up: 0, speed: .4, size: .26, g: 20, life: 3 }); } });
  }

  /* keg balloons */
  const balG = new THREE.LatheGeometry([[.0, -1.35], [.28, -1.3], [.62, -.75], [.95, -.1], [1, .3], [.82, .78], [.45, 1.08], [0, 1.18]].map(a => new THREE.Vector2(...a)), 40);
  const stripe = (a, b) => { const c = document.createElement('canvas'); c.width = 512; c.height = 4; const x = c.getContext('2d'); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 512 / 12, 0, 44, 4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  [[-24, 15, -22, 4.2, '#ff3d81', '#fff4dc'], [27, 19, -34, 5, '#19c7d8', '#ffd02e'], [-46, 25, -60, 5.4, '#ffb21a', '#7a1fa2']].forEach(([x, y, z, s, a, b], k) => {
    const g = new THREE.Group(); g.add(new THREE.Mesh(balG, new THREE.MeshStandardMaterial({ map: stripe(a, b), roughness: .5 })));
    const keg = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .42, 20), new THREE.MeshStandardMaterial({ color: '#dfe6f2', metalness: .75, roughness: .28 })); keg.position.y = -2.05; g.add(keg);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .62, 4), ropeM); r.position.set(cos(i * PI / 2) * .2, -1.6, sin(i * PI / 2) * .2); g.add(r); }
    g.scale.setScalar(s); group.add(g); let lift = 0, vy = 0; react(g, () => { vy += 9; burst(new THREE.Vector3(g.position.x, g.position.y - 2 * s, z), 20, { color: ['#fff6e0'], up: -2, speed: 3, size: .4, g: 6 }); });
    tickers.push((dt, t) => { vy += (-lift * 1.3 - vy * .9) * dt; lift += vy * dt; g.position.set(x + sin(t * .11 + k * 2) * 5, y + sin(t * .4 + k) * .9 + lift, z); g.rotation.set(sin(t * .5 + k) * .04, t * .12, vy * .015); });
  });

  return { clickable, burst, height, update(dt, t) { U.t.value = t; for (const f of tickers) f(dt, t); } };
}
