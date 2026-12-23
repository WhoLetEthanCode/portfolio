import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { places, items, links } from '../content.js';
import { createLandscape } from './landscape.js';
import { createArms } from './arms.js';

const $ = s => document.querySelector(s), { PI, sin, cos, min, max, abs, exp } = Math, RAD = PI / 180;
const clamp = (x, a, b) => min(b, max(a, x)), ease = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KIND = { marketing: ['Marketing', '#ff3d81'], consulting: ['Consulting', '#ffd02e'], video: ['Video', '#19e0ff'], job: ['Job', '#a8f03c'] };
const FILTERS = [['all', 'All', '#ffffff'], ['marketing', 'Marketing', KIND.marketing[1]], ['consulting', 'Consulting', KIND.consulting[1]], ['video', 'Videos & Podcasts', KIND.video[1]], ['job', 'Jobs', KIND.job[1]], ['bev', 'Beverages', '#ffb21a']];
const matches = (it, f) => f === 'all' || (f === 'bev' ? it.bev : it.kind === f || it.also === f);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const titleHTML = s => esc(s).replace(/(^|\s)(#[^\s#]+)/g, '$1<span class="hash">$2</span>');
const thumb = it => it.img || (it.youtube && `img/yt-${it.youtube}.jpg`);

/* ── static page parts ── */
$('#links').innerHTML = `<a href="${links.linkedin}" target="_blank" rel="noopener">LinkedIn</a>` + (links.resume ? `<a href="${links.resume}" target="_blank" rel="noopener">Résumé</a>` : '');
$('#creditsBtn').onclick = () => $('#credits').showModal();
$('#filters').innerHTML = FILTERS.map(([k, n, c]) => `<button type="button" data-f="${k}" aria-pressed="${k === 'all'}"><i class="dot" style="--c:${c}"></i>${n}</button>`).join('');

/* ── panel ── */
const panel = $('#panel'); let openPlace = null, filter = 'all', lastFocus = null;
const textHTML = t => { if (!t || !t.trim()) return ''; return '<div class="text">' + t.trim().split(/\n\s*\n/).map(b => { const L = b.split('\n'); return L.every(l => /^\s*- /.test(l)) ? '<ul>' + L.map(l => `<li>${esc(l.replace(/^\s*- /, ''))}</li>`).join('') + '</ul>' : `<p>${esc(b)}</p>`; }).join('') + '</div>'; };
const bar = (label, back) => `<div class="bar">${back ? '<button type="button" data-back>Back</button>' : ''}<b>${esc(label)}</b><button type="button" data-close aria-label="Close">✕</button></div>`;
const listFor = id => items.filter(i => i.place === id && matches(i, filter));
function showList(id) {
  const p = places[id], L = listFor(id); if (L.length === 1) return showItem(L[0], false);
  panel.innerHTML = bar('') + `<div class="body"><h2>${esc(p.name)}</h2><ul class="rows">` + L.map(it => `<li><button type="button" data-i="${items.indexOf(it)}">${thumb(it) ? `<img class="th" src="${thumb(it)}" alt="" loading="lazy">` : `<span class="th" style="--c:${KIND[it.kind][1]}"></span>`}<span>${titleHTML(it.title)}<small><i class="dot" style="--c:${KIND[it.kind][1]}"></i>${it.org ? esc(it.org) : KIND[it.kind][0]}</small></span></button></li>`).join('') + '</ul></div>'; reveal();
}
function showItem(it, back) {
  let media = '';
  if (it.youtube) media = `<button type="button" class="media play${it.short ? ' short' : ''}" data-yt="${it.youtube}" aria-label="Play video"><img src="${thumb(it)}" alt=""></button>`;
  else if (it.img && !it.gallery) media = `<a class="media doc" href="${it.link}" target="_blank" rel="noopener" tabindex="-1"><img src="${it.img}" alt=""></a>`;
  const go = it.link ? `<a class="go" href="${it.link}" target="_blank" rel="noopener">${/docs\.google/.test(it.link) ? 'Open the document' : /\.pdf$/.test(it.link) ? 'Open the PDF' : /instagram/.test(it.link) ? 'Open Instagram' : 'Open the channel'}</a>` : '';
  panel.innerHTML = bar(back ? places[it.place].name : '', back) + `<div class="body">${media}<h2>${titleHTML(it.title)}</h2><p class="meta">${it.org ? `<span>${esc(it.org)}</span>` : ''}${it.when ? `<span>${esc(it.when)}</span>` : ''}<span>${esc(places[it.place].name)}</span><span><i class="dot" style="--c:${KIND[it.kind][1]}"></i>${KIND[it.kind][0]}</span></p>${textHTML(it.text)}${go}${it.gallery ? `<div class="gallery">${it.gallery.map(g => `<img src="${g}" alt="" loading="lazy">`).join('')}</div>` : ''}</div>`; reveal();
}
function reveal() { if (!panel.classList.contains('open')) lastFocus = document.activeElement; panel.classList.add('open'); panel.inert = false; panel.scrollTop = 0; panel.querySelector('[data-back],[data-close]').focus({ preventScroll: true }); }
function openAt(id) { openPlace = id; showList(id); tour.pause(); tour.stopAt(id); }
function closePanel() { if (!openPlace) return; openPlace = null; panel.classList.remove('open'); panel.inert = true; panel.querySelectorAll('iframe').forEach(f => f.remove()); (lastFocus || $('#stage')).focus?.({ preventScroll: true }); tour.pause(5); }
panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if ('close' in b.dataset) closePanel(); else if ('back' in b.dataset) showList(openPlace); else if (b.dataset.i) showItem(items[b.dataset.i], true);
  else if (b.dataset.yt) { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = 'Video'; const d = document.createElement('div'); d.className = b.className.replace('play', ''); d.append(f); b.replaceWith(d); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#credits').open) closePanel(); });

/* ── renderer ── */
const canvas = $('#stage'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#loading').remove(); const d = document.createElement('div'); d.className = 'fallback'; d.innerHTML = items.map(i => `<a href="${i.link || (i.youtube ? 'https://youtu.be/' + i.youtube : '#')}">${esc(i.title)} (${esc(places[i.place].name)})</a>`).join(''); document.body.append(d); throw e; }
renderer.autoClear = false; let ratio = min(devicePixelRatio, 1.75); renderer.setPixelRatio(ratio);
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#ff8f66', 70, 330);
const camera = new THREE.PerspectiveCamera(38, 1, .5, 700);
const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environment = env; scene.environmentIntensity = .4;
scene.add(new THREE.HemisphereLight('#ffd7f0', '#7a2f9a', 1.7)); const sunL = new THREE.DirectionalLight('#ffe0a8', 2.6); sunL.position.set(-30, 32, 22); scene.add(sunL); const back = new THREE.DirectionalLight('#ff5fae', 1.6); back.position.set(30, 5, -30); scene.add(back);
const land = createLandscape(scene);

/* ── globe (three-globe, the engine behind Globe.GL) ── */
const progress = p => $('#loading i')?.style.setProperty('--p', p + '%');
window.THREE = { ...THREE };
await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/three-globe.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); }); progress(30);
const R = 100, GY = 4.2, globeRoot = new THREE.Group(), spin = new THREE.Group(); globeRoot.position.y = GY; globeRoot.scale.setScalar(.1); globeRoot.add(spin); scene.add(globeRoot);
const texL = new THREE.TextureLoader(), [earth, bump] = await Promise.all([texL.loadAsync('img/earth.jpg'), texL.loadAsync('img/bump.jpg')]); earth.colorSpace = THREE.SRGBColorSpace; earth.anisotropy = renderer.capabilities.getMaxAnisotropy(); progress(55);
const globe = new ThreeGlobe({ animateIn: false, waitForGlobeReady: false }).globeMaterial(new THREE.MeshPhysicalMaterial({ map: earth, bumpMap: bump, bumpScale: 5, roughness: .72, clearcoat: .22, clearcoatRoughness: .45, emissive: '#ffffff', emissiveMap: earth, emissiveIntensity: .2, envMapIntensity: .5 }))
  .showAtmosphere(true).atmosphereColor('#ffb3f0').atmosphereAltitude(.2)
  .ringsData([]).ringColor(d => t => `rgba(${d.rgb},${(1 - t) ** 1.5})`).ringMaxRadius(6).ringPropagationSpeed(3).ringRepeatPeriod(900).ringAltitude(.006);
spin.add(globe);
const dirOf = (lat, lng) => new THREE.Vector3(cos(lat * RAD) * sin(lng * RAD), sin(lat * RAD), cos(lat * RAD) * cos(lng * RAD));

/* ── pins: a stem at the true spot, one bead per item; heads nudge apart when crowded ── */
const pinGroup = new THREE.Group(); spin.add(pinGroup); const beadG = new THREE.SphereGeometry(1, 28, 20), beadM = {}, stemM = new THREE.MeshStandardMaterial({ color: '#fff4dc', roughness: .35 }), hitM = new THREE.MeshBasicMaterial({ visible: false }), pins = {};
for (const k in KIND) beadM[k] = new THREE.MeshPhysicalMaterial({ color: KIND[k][1], emissive: KIND[k][1], emissiveIntensity: .42, roughness: .22, clearcoat: 1 });
const numSprite = n => { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#1d0b45'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.fillStyle = '#fff4dc'; x.font = '700 54px Familjen,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 48, 51); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.setScalar(4.4); return s; };
const heads = Object.entries(places).map(([id, p]) => ({ id, base: dirOf(p.lat, p.lng), d: dirOf(p.lat, p.lng) }));
{ const b = heads.find(h => places[h.id].home); b.d.add(new THREE.Vector3(.09, -.03, .03)).normalize(); b.keep = b.d.clone(); }
for (let k = 0; k < 160; k++) for (let i = 0; i < heads.length; i++) { for (let j = 0; j < i; j++) { const a = heads[i].d, b = heads[j].d, g = a.angleTo(b), m = 5.6 * RAD; if (g < m) { const v = a.clone().sub(b); if (v.lengthSq() < 1e-8) v.set(.01, .02, 0); v.setLength((m - g) * .25); a.add(v).normalize(); b.sub(v).normalize(); } } heads[i].d.lerp(heads[i].keep || heads[i].base, .012).normalize(); }
const UP = new THREE.Vector3(0, 1, 0);
for (const h of heads) { const g = new THREE.Group(), a = h.base.clone().multiplyScalar(R), b = h.d.clone().multiplyScalar(R * 1.07), L = a.distanceTo(b);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.42, .13, L, 10), stemM); stem.position.copy(a).lerp(b, .5); stem.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); const head = new THREE.Group(); head.position.copy(b); head.quaternion.setFromUnitVectors(UP, h.d); g.add(stem, head); pinGroup.add(g);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(3.7, 10, 8), hitM); hit.position.y = 1.8; hit.userData.pin = h.id; head.add(hit); pins[h.id] = { id: h.id, g, head, hit, beads: [], on: true, s: 1, d: h.d, base: h.base }; }
const setFilter = f => { filter = f; for (const id in pins) { const p = pins[id], L = listFor(id); p.beads.forEach(b => p.head.remove(b)); p.beads = []; p.on = L.length > 0; if (!p.on) continue;
    const shown = [...new Set(L.map(i => i.kind))]; let y = 1.1; const ks = L.length <= 3 ? L.map(i => i.kind) : shown.slice(0, 4); ks.forEach((k, i) => { const m = new THREE.Mesh(beadG, beadM[k]), s = 1.75 - i * .22; m.scale.setScalar(s); y += i ? s * .82 : 0; m.position.y = y; y += s * .82; p.head.add(m); p.beads.push(m); }); if (L.length > 1) { const n = numSprite(L.length); n.position.y = y + 2.1; p.head.add(n); p.beads.push(n); } }
  document.querySelectorAll('#filters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f)); };
$('#filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; closePanel(); setFilter(b.dataset.f); tour.restart(); });

/* Boston gets the star */
const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? 1.75 : 4; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .8, bevelSize: .35, bevelThickness: .5, bevelSegments: 4 }); g.center(); return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#ffd338', emissive: '#ff9d00', emissiveIntensity: .55, metalness: .35, roughness: .2, clearcoat: 1 })); })();
{ const h = Object.values(pins).find(p => places[p.id].home), holder = new THREE.Group(); holder.position.copy(h.base).multiplyScalar(R * 1.15); holder.quaternion.setFromUnitVectors(UP, h.base); star.userData.pin = h.id; star.scale.setScalar(.95); holder.add(star); spin.add(holder); }

/* ── the touring plane and its red dotted line ── */
const gltf = new GLTFLoader(), loadPlane = async (file, noseX, size) => { const o = (await gltf.loadAsync(`models/${file}.glb`)).scene, b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), w = new THREE.Group(), n = new THREE.Group(); o.position.sub(c); n.add(o); n.scale.setScalar(size / max(z.x, z.y, z.z)); if (noseX) n.rotation.y = -PI / 2; w.add(n); o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.metalness = min(m.material.metalness ?? 0, .2); if (m.material.emissive) { m.material.emissive.copy(m.material.color).multiplyScalar(.14); } } }); return w; };
const [hero, p1, p2, p3, p4, arms] = await Promise.all([loadPlane('tour', true, 15), loadPlane('biplane-red', true, 3.6), loadPlane('biplane-orange', true, 3.4), loadPlane('jet-blue', false, 5.2), loadPlane('dog-plane', true, 3), createArms(env)]); progress(92);
spin.add(hero); hero.visible = false;
const trailM = new THREE.ShaderMaterial({ transparent: true, uniforms: { p: { value: 0 }, n: { value: 20 }, o: { value: 1 } }, vertexShader: 'varying float x;void main(){x=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float x;uniform float p,n,o;void main(){if(x>p||fract(x*n)>.58)discard;gl_FragColor=vec4(1.,.03,.10,o);}' });
const trail = new THREE.Mesh(new THREE.BufferGeometry(), trailM); trail.visible = false; spin.add(trail);

const ambient = [[p1, 15.5, 6, .17, .30, 0], [p2, 19, 1.5, -.13, -.22, 2], [p3, 27, 13, .1, .10, 4], [p4, 13.6, -1.5, -.2, .42, 5]].map(([o, r, y, w, inc, ph]) => { const a = { o, r, y, w, inc, ph, roll: 0 }; scene.add(o); o.traverse(m => { if (m.isMesh) { m.userData.react = () => { if (a.roll <= 0) a.roll = 1; land.burst(o.position, 14, { color: ['#fff6e0', '#ffcf4d'], up: 2, speed: 3, size: .22, g: 5 }); }; land.clickable.push(m); } }); return a; });
const pathAt = (a, th, v) => v.set(cos(th) * a.r * 1.25, GY + a.y + sin(th + a.ph) * a.r * a.inc, sin(th) * a.r - 5);

/* ── view state: which point of the globe faces the camera ── */
const view = { lat: 24, lng: -60, vlat: 0, vlng: 0, zoom: 1, tz: 1, shift: 0 }, wrap = d => ((d + 540) % 360) - 180;
const latLng = d => ({ lat: Math.asin(clamp(d.y, -1, 1)) / RAD, lng: Math.atan2(d.x, d.z) / RAD });
const tag = $('#tag'); let hover = null;
const tour = {
  mode: 'wait', t: 0, at: null, idle: 0, seen: [], goal: null,
  ids() { return Object.values(pins).filter(p => p.on).map(p => p.id); },
  pause(extra = 11) { this.idle = extra; if (this.mode === 'stop') this.mode = 'wait'; },
  stopAt(id) { const l = latLng(pins[id].base); this.goal = { lat: clamp(l.lat, -62, 62), lng: l.lng }; if (this.mode === 'fly') { this.mode = 'wait'; hero.visible = trail.visible = false; } this.at = id; this.ring(id); },
  ring(id) { const c = new THREE.Color(KIND[listFor(id)[0]?.kind || 'marketing'][1]); globe.ringsData([{ lat: places[id].lat, lng: places[id].lng, rgb: [c.r, c.g, c.b].map(v => Math.pow(v, 1 / 2.2) * 255 | 0).join() }]); },
  restart() { this.seen = []; this.mode = 'wait'; this.idle = .4; this.at = null; this.goal = null; hero.visible = trail.visible = false; globe.ringsData([]); },
  next() { const all = this.ids(); if (all.length === 1) return all[0] === this.at ? null : all[0]; let left = all.filter(i => !this.seen.includes(i) && i !== this.at); if (!left.length) { this.seen = []; left = all.filter(i => i !== this.at); }
    const from = pins[this.at]?.base || dirOf(view.lat, view.lng); const far = left.filter(i => pins[i].base.angleTo(from) > .3); return (far.length ? far : left).sort((a, b) => pins[a].base.angleTo(from) - pins[b].base.angleTo(from))[Math.floor(Math.random() * min(3, (far.length || left.length)))]; },
  fly(to) { const from = this.at && pins[this.at].on ? this.at : null; this.goal = null; if (!from || calm) { this.stopAt(to); this.arrive(to); return; }
    const a = pins[from].base, b = pins[to].base, ang = max(a.angleTo(b), .02), alt = .06 + ang * .12, s = sin(ang); this.pt = (u, v = new THREE.Vector3()) => v.copy(a).multiplyScalar(sin((1 - u) * ang) / s).addScaledVector(b, sin(u * ang) / s).normalize().multiplyScalar(R * (1.035 + alt * sin(PI * u)));
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => this.pt(i / 59))); trail.geometry.dispose(); trail.geometry = new THREE.TubeGeometry(curve, 160, .55, 8); trailM.uniforms.n.value = Math.round(ang * R / 3.6); trailM.uniforms.o.value = 1; trail.visible = hero.visible = true; this.dur = 2.6 + ang * 2.3; this.to = to; this.t = 0; this.mode = 'fly'; globe.ringsData([]); },
  arrive(id) { this.at = id; this.seen.push(id); this.mode = 'stop'; this.t = 0; this.ring(id); },
  update(dt) {
    if (openPlace) return; if (this.idle > 0) { this.idle -= dt; if (this.mode !== 'fly') return; }
    this.t += dt; if (this.mode === 'wait') { const n = this.next(); if (n) this.fly(n); else this.idle = 3; }
    else if (this.mode === 'fly') { const u = ease(this.t / this.dur); const p = this.pt(u), f = this.pt(min(1, u + .01)); if (u > .985) f.copy(p).add(p.clone().sub(this.pt(u - .01))); hero.position.copy(p); const m = new THREE.Matrix4(), z = f.sub(p).normalize(), y = p.clone().normalize(), x = y.clone().cross(z).normalize(); y.copy(z).cross(x); m.makeBasis(x, y, z); hero.quaternion.setFromRotationMatrix(m); hero.rotateZ(sin(this.t * 1.7) * .12); hero.scale.setScalar(clamp(min(u, 1 - u) * 14, .001, 1)); trailM.uniforms.p.value = u; if (!drag && this.idle <= 0) this.goal = latLng(this.pt(min(1, u + .06)).normalize()); if (this.t >= this.dur) { hero.visible = false; this.idle <= 0 ? this.arrive(this.to) : (this.mode = 'wait', this.at = this.to); } }
    else if (this.mode === 'stop' && this.t > (calm ? 7 : 3.8)) { this.mode = 'wait'; }
  },
};

/* ── pointer: drag to spin, pinch or wheel to zoom, click to poke things ── */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(9, 9), pts = new Map(); let drag = false, moved = 0, pinch = 0; const mouse = { x: 0, y: 0 };
const ndc = e => ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
const globeHit = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), hitM); globeRoot.add(globeHit);
function pick() {
  ray.setFromCamera(ptr, arms.cam); const a = ray.intersectObjects(arms.hits, false)[0]; if (a) return { arm: a.object.userData.arm };
  ray.setFromCamera(ptr, camera); const H = ray.intersectObjects([globeHit, star, ...Object.values(pins).filter(p => p.on).map(p => p.hit), ...land.clickable], false).filter(h => !(h.object === star && !pins[star.userData.pin].on))[0]; if (!H) return null;
  if (H.object.userData.pin) return { pin: H.object.userData.pin }; if (H.object === globeHit) return { globe: true }; return { react: H.object.userData.react, hit: H };
}
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = true; moved = 0; pinch = 0; view.vlat = view.vlng = 0; });
canvas.addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; ndc(e); const q = pts.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.tz = clamp(view.tz * pinch / d, .5, 1.25); pinch = d; moved = 99; return; }
  moved += abs(dx) + abs(dy); if (moved < 7) return; canvas.classList.add('drag'); tour.goal = null; tour.pause(); const k = .2 * view.zoom * 800 / innerHeight; view.lng -= dx * k; view.lat = clamp(view.lat + dy * k, -80, 80); view.vlng = -dx * k * 60; view.vlat = dy * k * 60; });
const up = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) { pinch = 0; return; } drag = false; canvas.classList.remove('drag'); if (moved >= 7 || e.type === 'pointercancel') return; ndc(e); const h = pick();
  if (h?.pin) openAt(h.pin); else if (h && 'arm' in h) { arms.arms[h.arm].act === 'idle' ? arms.cheers() : 0; } else if (h?.react) h.react(h.hit); else if (openPlace) closePanel(); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => ptr.set(9, 9));
canvas.addEventListener('wheel', e => { e.preventDefault(); view.tz = clamp(view.tz * exp(e.deltaY * .0012), .5, 1.25); tour.pause(6); }, { passive: false });
canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [0, -12], ArrowRight: [0, 12], ArrowUp: [10, 0], ArrowDown: [-10, 0] }[e.key]; if (k) { tour.pause(); tour.goal = { lat: clamp(view.lat + k[0], -80, 80), lng: view.lng + k[1] }; } else if (e.key === 'Enter') { const l = dirOf(view.lat, view.lng), c = tour.ids().sort((a, b) => pins[a].base.angleTo(l) - pins[b].base.angleTo(l))[0]; if (c) openAt(c); } });

let W = 0, Hh = 0, baseD = 44;
const resize = () => { W = innerWidth; Hh = innerHeight; renderer.setSize(W, Hh, false); camera.aspect = W / Hh; baseD = max(43, 11.6 / (Math.tan(19 * RAD) * camera.aspect)); arms.resize(W, Hh); }; addEventListener('resize', resize); resize();

/* ── loop ── */
const starQ = new THREE.Quaternion(), starR = new THREE.Quaternion(), starE = new THREE.Euler();
const v3 = new THREE.Vector3(), camP = new THREE.Vector3(), prevP = new THREE.Vector3(); let last = performance.now(), T = 0, slow = 0, frames = 0, hoverTick = 0, px = 0, py = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = min(.05, max(.001, raw)); T += dt;
  if (++frames > 60 && raw < .5) { slow = slow * .97 + raw * .03; if (slow > .03 && ratio > .8) { ratio = max(.8, ratio * .82); renderer.setPixelRatio(ratio); renderer.setSize(W, Hh, false); slow = .016; frames = 0; } }
  tour.update(dt);
  if (tour.goal && !drag) { const k = 1 - exp(-dt * 2.6); view.lng += wrap(tour.goal.lng - view.lng) * k; view.lat += (tour.goal.lat - view.lat) * k; }
  else if (!drag) { view.lng += view.vlng * dt; view.lat = clamp(view.lat + view.vlat * dt, -80, 80); const f = exp(-2.6 * dt); view.vlng *= f; view.vlat *= f; }
  spin.rotation.set((view.lat - 6) * RAD, -view.lng * RAD, 0, 'XYZ');
  view.zoom += (view.tz * (openPlace ? .84 : tour.mode === 'stop' ? .93 : 1) - view.zoom) * (1 - exp(-dt * 2.2));
  px += (mouse.x - px) * .04; py += (mouse.y - py) * .04; const D = baseD * view.zoom; camera.position.set(px * 2.2, GY + 1.6 - py * 1.1, D); camera.lookAt(0, GY - 1.7 * view.zoom, 0);
  const narrow = W <= 760, tgt = openPlace ? 1 : 0; view.shift += (tgt - view.shift) * (1 - exp(-dt * 5)); camera.setViewOffset(W, Hh, narrow ? 0 : view.shift * 235, narrow ? view.shift * Hh * .28 : 0, W, Hh);
  land.update(calm ? dt * .25 : dt, T); for (const a of ambient) { const th = T * a.w * (calm ? .3 : 1) + a.ph; pathAt(a, th, a.o.position); pathAt(a, th + .02 * Math.sign(a.w), prevP); a.o.lookAt(prevP); a.o.rotateZ(-Math.sign(a.w) * .28); if (a.roll > 0) { a.roll -= dt * .8; a.o.rotateZ(ease(1 - a.roll) * PI * 2); } }
  star.quaternion.copy(star.parent.getWorldQuaternion(starQ)).invert().multiply(starR.setFromEuler(starE.set(0, sin(T * 1.6) * .7, sin(T * .9) * .12))); star.visible = pins[star.userData.pin].on;
  for (const id in pins) { const p = pins[id], s = !p.on ? 0 : id === hover ? 1.4 : id === tour.at && tour.mode !== 'fly' ? 1.28 : 1; p.s += (s - p.s) * (1 - exp(-dt * 11)); p.g.visible = p.s > .02; p.head.scale.setScalar(max(.001, p.s)); p.g.children[0].scale.set(p.s, 1, p.s); }
  if (++hoverTick % 4 === 0 && !drag && matchMedia('(hover:hover)').matches) { const h = abs(ptr.x) <= 1 ? pick() : null; hover = h?.pin || null; canvas.classList.toggle('point', !!h && !h.globe); }
  const show = hover || (!openPlace && tour.mode === 'stop' && tour.at); let vis = false;
  if (show && pins[show]?.on) { const p = pins[show]; p.head.getWorldPosition(v3); camP.copy(p.d).applyQuaternion(spin.quaternion); if (camP.z > .2) { vis = true; v3.project(camera); const key = show + filter; if (tag.dataset.k !== key) { const L = listFor(show); tag.dataset.k = key; tag.innerHTML = L.length === 1 ? `${titleHTML(L[0].title)}<small>${esc(places[show].name)}</small>` : esc(places[show].name); } tag.hidden = false; const x = clamp((v3.x + 1) / 2 * W + 22, 8, W - tag.offsetWidth - 8), y = clamp((1 - v3.y) / 2 * Hh - tag.offsetHeight - 14, 8, Hh - 90); tag.style.transform = `translate(${x}px,${y}px)`; } } if (!vis) tag.hidden = true;
  arms.update(dt, T, calm);
  renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(arms.scene, arms.cam);
}
await document.fonts.ready; setFilter('all'); renderer.compile(scene, camera); progress(100);
tour.at = Object.keys(places).find(k => places[k].home); { const l = latLng(pins[tour.at].base); view.lat = l.lat - 4; view.lng = l.lng - 24; tour.goal = l; tour.arrive(tour.at); }
requestAnimationFrame(t => { last = t; frame(t); }); setTimeout(() => { $('#loading').classList.add('done'); setTimeout(() => $('#loading').remove(), 900); }, 200);
if (/^(localhost|127\.)/.test(location.hostname)) window.__dbg = { view, tour, arms, pins, land, openAt, closePanel, setFilter, renderer, camera, scene };
