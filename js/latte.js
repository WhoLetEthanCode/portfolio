/* Iced matcha latte. The slosh itself is still the shallow-water solver in arms.js; this adds what a latte has and a beer doesn't:
   - two liquids: a small 3D flow solver (Boussinesq: heavier milk sinks, lighter matcha rises) carrying the matcha as it billows and mixes.
     Its vertical axis is a fraction of the local depth, so the layers stretch and lean with the sloshing surface.
   - ice: rigid cubes with Archimedes buoyancy at eight points each, drag against the moving liquid, and real cube-to-cube contact.
   - milk is cloudy: ice only shows where it is close to the glass, fading with the depth of latte in front of it. */
import * as THREE from 'three';
import * as CANNON from '../vendor/cannon-es.js';
const { sin, cos, PI, max, min, hypot, random, floor, abs, exp, sqrt } = Math, clamp = (x, a, b) => min(b, max(a, x));
const M = 24, NI = 8, LIGHTER = .035, ICE = .9;                       // depth cells, cubes, density gap of matcha to milk, density of ice

export class Latte {
  constructor(beer, { RM, H, innerR }) {
    Object.assign(this, { beer, RM, H, innerR }); const n = this.n = beer.n, N2 = n * n, S = N2 * M; this.dx = beer.dx;
    for (const k of ['c', 'u', 'v', 'w', 'c1', 'u1', 'v1', 'w1', 'p', 'p1', 'dv']) this[k] = new Float32Array(S);
    /* liquid cells and their six neighbours; a wall neighbour points back at the cell itself */
    const cells = [], nb = [], mk = beer.mask, at = (i, j) => i >= 0 && j >= 0 && i < n && j < n && mk[j * n + i];
    for (let k = 0; k < M; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = (k * n + j) * n + i; if (!at(i, j)) continue; cells.push(q); nb.push(at(i - 1, j) ? q - 1 : q, at(i + 1, j) ? q + 1 : q, k ? q - N2 : q, k < M - 1 ? q + N2 : q, at(i, j - 1) ? q - n : q, at(i, j + 1) ? q + n : q); }
    this.cells = Int32Array.from(cells); this.nb = Int32Array.from(nb);
    /* cells outside the glass copy the nearest cell inside, so nothing bleeds in from the wall */
    this.out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!at(i, j)) { let b = 1e9, w = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (at(x, y)) { const d = (x - i) ** 2 + (y - j) ** 2; if (d < b) { b = d; w = y * n + x; } } this.out.push(j * n + i, w); }
    this.bytes = new Uint8Array(S); const t = this.tex = new THREE.Data3DTexture(this.bytes, n, n, M); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1;
    this.world = new CANNON.World({ gravity: new CANNON.Vec3() }); this.world.defaultContactMaterial.friction = .02; this.world.defaultContactMaterial.restitution = .15;
    this.cubes = Array.from({ length: NI }, () => { const e = .225 + random() * .045, m = (e / .25) ** 3, b = new CANNON.Body({ mass: m, angularDamping: .3, linearDamping: .02 }); b.addShape(new CANNON.Box(new CANNON.Vec3(e / 2, e / 2, e / 2))); this.world.addBody(b); return { b, e, m }; });
    this.uni = { liq: { value: t }, box: { value: this.cubes.map(() => new THREE.Matrix4()) }, t: { value: 0 } }; this.pour();
  }
  /* a fresh glass: milk, then matcha poured over the ice, some of it still plunging */
  pour() {
    const { n, c, u, v, w, p } = this; u.fill(0); v.fill(0); w.fill(0); p.fill(0); const jets = Array.from({ length: 5 }, (_, i) => { const a = i * 1.35 + random(), r = .3 + random() * .5; return [(cos(a) * r + 1) * n / 2, (sin(a) * r + 1) * n / 2, 1.2 + random() * 1.6]; });
    for (const q of this.cells) { const i = q % n, j = floor(q / n) % n, k = floor(q / n / n), s = (k + .5) / M, jet = jets.reduce((m, [x, y, z]) => max(m, z * exp(-((x - i) ** 2 + (y - j) ** 2) / 5)), 0); c[q] = clamp((s - .55 + .09 * jet + .02 * sin(i * 1.3) * cos(j * 1.1)) * 11 + .5, 0, 1); v[q] = -jet * 1.5 * s; }
    this.cubes.forEach(({ b }, i) => { const a = i * 2.4, r = i % 4 ? .17 : .02; b.position.set(cos(a) * r, .5 + i * .14, sin(a) * r); b.quaternion.setFromEuler(random() * 6, random() * 6, random() * 6); b.velocity.setZero(); b.angularVelocity.setZero(); });
    this.seal(c); this.upload();
  }
  seal(f) { const { out } = this, N2 = this.n * this.n; for (let k = 0; k < M; k++) for (let q = 0; q < out.length; q += 2) f[k * N2 + out[q]] = f[k * N2 + out[q + 1]]; }
  upload() { const { bytes, c } = this; for (let q = 0; q < c.length; q++) bytes[q] = clamp(c[q], 0, 1) * 255; this.tex.needsUpdate = true; }

  /* a = effective gravity in the glass frame, lost = mean depth that just went over the rim */
  step(dt, a, lost) {
    dt = min(dt, .033); this.ice(dt, a); const { n, dx, cells, nb, beer, RM } = this, N2 = n * n, L = cells.length, { h, fx, fz } = beer, deep = max(.12, beer.level() * this.H), dy = deep / M; let { c, u, v, w } = this;
    /* what was drunk came off the top */
    if (lost > 0) { const keep = clamp(1 - lost / (deep + lost), .5, 1); for (let k = 0; k < M; k++) { const y = min(M - 1.001, (k + .5) * keep - .5), k0 = max(0, floor(y)), f = max(0, y - k0); for (let q = 0; q < N2; q++) c[k * N2 + q] = c[k0 * N2 + q] * (1 - f) + c[(k0 + 1) * N2 + q] * f; } }
    let mean = 0; for (let q = 0; q < L; q++) mean += c[cells[q]]; mean /= L;
    const damp = exp(-.45 * dt);
    for (let q = 0; q < L; q++) { const o = cells[q], g = o % N2, i = g % n, j = (g / n) | 0, s = (((o / N2) | 0) + .5) / M, m = q * 6, l = nb[m] % N2, r = nb[m + 1] % N2, d = nb[m + 4] % N2, e = nb[m + 5] % N2, dep = max(.08, h[g]), rho = LIGHTER * (mean - c[o]);
      const hx = r === l ? 0 : (h[r] - h[l]) / (dx * (r - l)), hz = e === d ? 0 : (h[e] - h[d]) / (dx * (e - d) / n), sh = dt * 2.2 * (2 * s - 1) / dep;
      u[o] = (u[o] + dt * rho * (a.x + a.y * s * hx) + sh * .5 * (fx[j * (n + 1) + i] + fx[j * (n + 1) + i + 1])) * damp;
      w[o] = (w[o] + dt * rho * (a.z + a.y * s * hz) + sh * .5 * (fz[g] + fz[g + n])) * damp; v[o] = (v[o] + dt * rho * a.y) * damp; }
    /* the cubes stir it */
    for (const { b, e } of this.cubes) { const x = (b.position.x + RM) / dx - .5, z = (b.position.z + RM) / dx - .5, R = e * .62 / dx, i0 = max(0, Math.ceil(x - R)), i1 = min(n - 1, floor(x + R)), j0 = max(0, Math.ceil(z - R)), j1 = min(n - 1, floor(z + R)), k = 1 - exp(-dt * 14);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const g = j * n + i; if (!beer.mask[g] || h[g] < .05) continue; const y = b.position.y / h[g] * M - .5, Ry = e * .62 / h[g] * M; for (let l = max(0, Math.ceil(y - Ry)); l <= min(M - 1, floor(y + Ry)); l++) { const o = l * N2 + g; u[o] += (b.velocity.x - u[o]) * k; v[o] += (b.velocity.y - v[o]) * k; w[o] += (b.velocity.z - w[o]) * k; } } }
    /* carry everything along the flow, tracing back from each cell */
    this.project(u, v, w, dy); for (const f of [u, v, w]) this.seal(f);
    const { c1, u1, v1, w1 } = this, half = n / 2 - .5, lim = RM / dx - .35;
    for (let q = 0; q < L; q++) { const o = cells[q], g = o % N2; let x = g % n - u[o] * dt / dx, z = ((g / n) | 0) - w[o] * dt / dx, y = ((o / N2) | 0) - v[o] * dt / dy; const rx = x - half, rz = z - half, r = hypot(rx, rz); if (r > lim) { x = half + rx * lim / r; z = half + rz * lim / r; }
      x = clamp(x, 0, n - 1.001); z = clamp(z, 0, n - 1.001); y = clamp(y, 0, M - 1.001); const i = x | 0, j = z | 0, k = y | 0, f = x - i, e = z - j, d = y - k, b = (k * n + j) * n + i;
      const A = (1 - f) * (1 - e), B = f * (1 - e), C = (1 - f) * e, D = f * e, lo = 1 - d, b2 = b + N2, tri = s => (s[b] * A + s[b + 1] * B + s[b + n] * C + s[b + n + 1] * D) * lo + (s[b2] * A + s[b2 + 1] * B + s[b2 + n] * C + s[b2 + n + 1] * D) * d; c1[o] = tri(c); u1[o] = tri(u); v1[o] = tri(v); w1[o] = tri(w); }
    /* tracing blurs a little and drifts the total: put the matcha back exactly */
    let m1 = 0; for (let q = 0; q < L; q++) m1 += c1[cells[q]]; const fix = m1 > 1e-3 ? clamp(mean * L / m1, .98, 1.02) : 1; for (let q = 0; q < L; q++) c1[cells[q]] = min(1, c1[cells[q]] * fix);
    [this.c, this.c1, this.u, this.u1, this.v, this.v1, this.w, this.w1] = [c1, c, u1, u, v1, v, w1, w]; this.seal(this.c); this.upload();
  }
  /* keep the flow incompressible: solve for pressure, subtract its gradient */
  project(u, v, w, dy) {
    const { cells, nb, dx, dv } = this, L = cells.length, ax = 1 / (dx * dx), ay = 1 / (dy * dy); let { p, p1 } = this;
    for (let q = 0, m = 0; q < L; q++, m += 6) { const o = cells[q], a = nb[m], b = nb[m + 1], d = nb[m + 2], e = nb[m + 3], f = nb[m + 4], g = nb[m + 5]; dv[o] = ((b === o ? -u[o] : u[b]) - (a === o ? -u[o] : u[a]) + (g === o ? -w[o] : w[g]) - (f === o ? -w[o] : w[f])) / (2 * dx) + ((e === o ? -v[o] : v[e]) - (d === o ? -v[o] : v[d])) / (2 * dy); }
    const inv = 1 / (4 * ax + 2 * ay); for (let s = 0; s < 10; s++) { for (let q = 0, m = 0; q < L; q++, m += 6) { const o = cells[q]; p1[o] = ((p[nb[m]] + p[nb[m + 1]] + p[nb[m + 4]] + p[nb[m + 5]]) * ax + (p[nb[m + 2]] + p[nb[m + 3]]) * ay - dv[o]) * inv; } [p, p1] = [p1, p]; }
    this.p = p; this.p1 = p1; for (let q = 0, m = 0; q < L; q++, m += 6) { const o = cells[q]; u[o] -= (p[nb[m + 1]] - p[nb[m]]) / (2 * dx); v[o] -= (p[nb[m + 3]] - p[nb[m + 2]]) / (2 * dy); w[o] -= (p[nb[m + 5]] - p[nb[m + 4]]) / (2 * dx); }
  }

  ice(dt, a) {
    const { beer, innerR, H, RM, n, dx } = this, sub = Math.ceil(dt / .0042), d = dt / sub, F = new CANNON.Vec3(), r = new CANNON.Vec3(), q = new CANNON.Vec3(), vp = new CANNON.Vec3(), K = 2600, Cn = 34;
    const flow = (x, z) => { const i = clamp(floor((x + RM) / dx), 0, n - 1), j = clamp(floor((z + RM) / dx), 0, n - 1), g = j * n + i, h = max(.08, beer.h[g]); return [.5 * (beer.fx[j * (n + 1) + i] + beer.fx[j * (n + 1) + i + 1]) / h, .5 * (beer.fz[g] + beer.fz[g + n]) / h]; };
    for (let s = 0; s < sub; s++) {
      for (const { b, e, m } of this.cubes) {
        b.force.x += a.x * m; b.force.y += a.y * m; b.force.z += a.z * m; const P = b.position, W = b.angularVelocity, [fu, fw] = flow(P.x, P.z);
        for (let k = 0; k < 8; k++) { r.set(k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1); b.quaternion.vmult(r, r); W.cross(r, vp);
          /* an eighth of the cube: how much of it is under the surface here? */
          const t = e / 4, x = P.x + r.x * t, y = P.y + r.y * t, z = P.z + r.z * t, wet = clamp((beer.sample(x, z) - y) / (e / 2) + .5, 0, 1), up = wet / ICE / 8 * m, dr = wet * m / 8 * 7;
          F.set(-a.x * up - (b.velocity.x + vp.x * t - fu) * dr, -a.y * up - (b.velocity.y + vp.y * t) * dr, -a.z * up - (b.velocity.z + vp.z * t - fw) * dr); r.scale(t, q); b.applyForce(F, q);
          /* and its corner against the inside of the glass, the base, and the brim */
          const g = e / 2 * .94, X = P.x + r.x * g, Y = P.y + r.y * g, Z = P.z + r.z * g, R = hypot(X, Z), pen = R - innerR(Y) + .012; F.set(0, 0, 0);
          if (pen > 0) { const nx = -X / R, nz = -Z / R, vn = (b.velocity.x + vp.x * g) * nx + (b.velocity.z + vp.z * g) * nz, f = max(0, K * pen - Cn * vn) * m; F.x += nx * f; F.z += nz * f; }
          const vy = b.velocity.y + vp.y * g; if (Y < 0) F.y += max(0, -K * Y - Cn * vy) * m; if (Y > H + .1) F.y -= max(0, K * (Y - H - .1) + Cn * vy) * m;
          if (F.x || F.y || F.z) { r.scale(g, q); b.applyForce(F, q); } } }
      this.world.step(d);
    }
    for (const c of this.cubes) { const { b, e } = c, P = b.position, sp = b.velocity.length(); if (!(abs(P.x) + abs(P.z) + abs(P.y) < 6)) { P.set(0, .6, 0); b.velocity.setZero(); b.angularVelocity.setZero(); } else if (sp > 14) b.velocity.scale(14 / sp, b.velocity);
      /* a cube in the way calms the slosh around it */
      const i = clamp(floor((P.x + RM) / dx), 1, n - 2), j = clamp(floor((P.z + RM) / dx), 1, n - 2), k = 1 - exp(-dt * 1.5); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const g = (j + y) * n + i + x; if (!beer.mask[g] || !beer.mask[g - 1] || !beer.mask[g - n] || beer.h[g] < .05) continue; const s = min(1, e / beer.h[g]) * k, A = (j + y) * (n + 1) + i + x; beer.fx[A] *= 1 - s; beer.fz[g] *= 1 - s; } }
  }

  materials() {
    const head = `precision highp sampler3D;varying vec3 n,p,s;varying vec3 eye;uniform sampler3D liq;uniform float t;uniform mat4 box[${NI}];
      float h3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.54);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
      float matcha(vec3 q){vec3 w=vec3(n3(q*vec3(9.,9.,7.)+t*.05),n3(q*vec3(9.,9.,7.)+31.),n3(q*vec3(11.,11.,8.)-t*.06+77.))-.5;vec3 w2=vec3(n3(q*26.+5.),n3(q*26.+50.),n3(q*vec3(26.,26.,18.)+90.))-.5;float c=texture(liq,q+w*vec3(.12,.12,.13)+w2*vec3(.04,.04,.035)).r,k=n3(q*vec3(15.,15.,3.6)+w*5.+vec3(0.,0.,t*.07))-.5+.45*w2.x;return clamp(c+k*2.6*c*(1.-c),0.,1.);}
      vec3 latte(float c){vec3 milk=vec3(.93,.90,.79),mid=vec3(.42,.58,.17),deep=vec3(.13,.30,.035);return mix(mix(milk,mid,smoothstep(.02,.5,c)),deep,smoothstep(.36,.92,c));}
      /* nearest ice behind this point, seen through the cloudy milk in between */
      vec3 iced(vec3 c,vec3 dir){float near=9.,face=0.;for(int i=0;i<${NI};i++){vec3 o=(box[i]*vec4(p,1.)).xyz,d=(box[i]*vec4(dir,0.)).xyz;vec3 k=1./(d+vec3(1e-5)),a=(-.5-o)*k,b=(.5-o)*k,lo=min(a,b),hi=max(a,b);float x=max(max(lo.x,lo.y),lo.z),y=min(min(hi.x,hi.y),hi.z);if(y>max(x,0.)&&max(x,0.)<near){near=max(x,0.);face=x==lo.x?.0:x==lo.y?1.:.5;}}
        return mix(c,mix(c*1.05,vec3(.80,.90,.80),.66)*(.84+.26*face),.9*exp(-near*17.));}`;
    const vert = `attribute vec3 sig;varying vec3 n,p,s;varying vec3 eye;void main(){p=position;s=sig;eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;NORMAL;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, side = THREE.DoubleSide, uniforms = this.uni;
    return { wall: new THREE.ShaderMaterial({ side, uniforms, vertexShader: vert.replace('NORMAL', 'n=normalize(normalMatrix*vec3(position.x,-.05,position.z))'),
      fragmentShader: head + `void main(){vec3 N=normalize(n);vec3 c=iced(latte(matcha(s)),normalize(p-eye));float l=.5+.5*dot(N,normalize(vec3(-.45,.55,.7)));c*=mix(vec3(.42,.36,.46),vec3(1.12,1.08,1.),smoothstep(.12,.95,l));c+=vec3(.16,.05,.10)*pow(1.-abs(N.z),3.);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }),
      top: new THREE.ShaderMaterial({ side, uniforms, vertexShader: vert.replace('NORMAL', 'n=normalize(normalMatrix*normal)'),
      fragmentShader: head + `void main(){vec3 N=normalize(n);if(N.z<0.)N=-N;vec3 c=latte(matcha(s));float r=length(s.xy-.5)*2.;
        /* a thin froth: pale bubbles, thickest round the edge */
        float f=n3(p*vec3(34.,8.,34.)),b=n3(p*vec3(90.,20.,90.)+9.);c=mix(c,vec3(.62,.72,.36),smoothstep(.45,.75,f*.6+b*.25+smoothstep(.55,1.,r)*.42)*.75);c=iced(c,normalize(p-eye));
        float l=.5+.5*dot(N,normalize(vec3(-.45,.75,.5)));c*=mix(vec3(.5,.45,.5),vec3(1.15,1.12,1.04),l);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }) };
  }
  meshes(parent) {
    const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), P = g.attributes.position, v = new THREE.Vector3(), w = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); w.copy(v).clampScalar(-.4, .4); v.sub(w); if (v.lengthSq()) v.setLength(.1); v.add(w); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ color: '#e6f6ee', roughness: .08, transparent: true, opacity: .62, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5 });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6);diffuseColor.a=clamp(.42+fr*.5,0.,.95);outgoingLight+=vec3(.10,.13,.10)+vec3(.25)*fr;\n#include <opaque_fragment>'); };
    this.mesh = new THREE.InstancedMesh(g, m, NI); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; parent.add(this.mesh); this.sync(0);
  }
  sync(t) { this.uni.t.value = t; const m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(); this.cubes.forEach(({ b, e }, i) => { m.compose(v.copy(b.position).setY(b.position.y + .07), q.copy(b.quaternion), s.setScalar(e)); this.mesh.setMatrixAt(i, m); this.uni.box.value[i].copy(m).invert(); }); this.mesh.instanceMatrix.needsUpdate = true; }
}
