import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { places, items, links } from '../content.js?v=7';
import { createLandscape, inkHull } from './landscape.js?v=7';
import { createArms } from './arms.js?v=5';

const $ = s => document.querySelector(s), { PI, sin, cos, min, max, abs, exp } = Math, RAD = PI / 180;
const clamp = (x, a, b) => min(b, max(a, x)), ease = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KIND = { job: ['Job', '#1dff2b'], bev: ['Beverage Manufacturing', '#b59cff'], consulting: ['Consulting', '#f0ff00'], video: ['Video', '#00f0ff'] };
const FILTERS = [['all', 'All', '#ffffff'], ['job', 'Jobs', KIND.job[1]], ['bev', 'Beverage Manufacturing', KIND.bev[1]], ['consulting', 'Consulting', KIND.consulting[1]], ['video', 'Videos & Podcasts', KIND.video[1]]];
/* settings from the three-dot menu, remembered on this device */
const opt = { hands: false, scene: false, still: false }; try { Object.assign(opt, JSON.parse(localStorage.getItem('portfolio-view') || '{}')); } catch {}
const kindName = it => it.podcast ? 'Podcast' : KIND[it.kind][0];
const matches = (it, f) => f === 'all' || it.kind === f || it.also === f || (f === 'bev' && !!it.bev);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const titleHTML = s => esc(s).replace(/(^|\s)(#[^\s#]+)/g, '$1<span class="hash">$2</span>');
const thumb = it => it.img || (it.youtube && `img/yt-${it.youtube}.jpg`);

/* ── static page parts ── */
$('#links').innerHTML = `<a href="${links.linkedin}" target="_blank" rel="noopener">LinkedIn</a>` + (links.resume ? `<a href="${links.resume}" target="_blank" rel="noopener">Résumé</a>` : '');
$('#creditsBtn').onclick = () => $('#credits').showModal();
$('#filters').innerHTML = FILTERS.map(([k, n, c]) => `<button type="button" data-f="${k}" aria-pressed="${k === 'all'}"><i class="dot" style="--c:${c}"></i>${n}</button>`).join('');

/* ── panel ── */
const panel = $('#panel'); let openPlace = null, filter = 'all', lastFocus = null;
/* set while the travelling globe has opened the panel by itself: seconds shown, seconds to stay, seconds the visitor is holding it */
let auto = null;
const textHTML = t => { if (!t || !t.trim()) return ''; return '<div class="text">' + t.trim().split(/\n\s*\n/).map(b => { const L = b.split('\n'); return L.every(l => /^\s*- /.test(l)) ? '<ul>' + L.map(l => `<li>${esc(l.replace(/^\s*- /, ''))}</li>`).join('') + '</ul>' : `<p>${esc(b)}</p>`; }).join('') + '</div>'; };
const bar = (label, back) => `<div class="bar">${back ? '<button type="button" data-back>Back</button>' : ''}<b>${esc(label)}</b><button type="button" data-close aria-label="Close">✕</button></div>`;
const order = Object.keys(KIND), listFor = id => items.filter(i => i.place === id && matches(i, filter)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
const row = (it, sub) => `<li><button type="button" data-i="${items.indexOf(it)}">${thumb(it) ? `<img class="th" src="${thumb(it)}" alt="" loading="lazy">` : `<span class="th" style="--c:${KIND[it.kind][1]}" aria-hidden="true">${esc(it.title[0])}</span>`}<span>${titleHTML(it.title)}<small><i class="dot" style="--c:${KIND[it.kind][1]}"></i>${esc(sub)}${it.when ? `<span>${esc(it.when)}</span>` : ''}</small></span></button></li>`;
let masterY = 0, master = null;                                                    // null, or one of SORTS while the master list is in use
function showList(id) {
  const p = places[id], L = listFor(id); if (L.length === 1) return showItem(L[0], false);
  panel.innerHTML = bar('') + `<div class="body"><h2>${esc(p.name)}</h2><ul class="rows">` + L.map(it => row(it, it.org || kindName(it))).join('') + '</ul></div>'; reveal();
}
/* start date as a number, from 'Mar 2024', '2024' or 'Jun 2024 - Present' */
const began = it => { const [, mo, y] = /^(?:([A-Z][a-z]{2}) )?(\d{4})/.exec(it.when || '') || []; return y ? +y + (mo ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(mo) / 36 + .01 : 0) : 0; };
const byTime = dir => { const L = items.filter(began).sort((a, b) => dir * (began(a) - began(b))), g = new Map(); for (const i of L) { const y = Math.floor(began(i)); g.set(y, [...(g.get(y) || []), i]); } return [...g, ['No date', items.filter(i => !began(i))]].map(([k, v]) => [String(k), v]); };
const SORTS = [['place', 'By location'], ['kind', 'By type'], ['time', 'By time'], ['reverse', 'By reverse time']];
function showMaster(by, focus) {
  master = by; openPlace = openPlace || '*'; const byName = (a, b) => a.localeCompare(b), groups = by === 'time' ? byTime(1) : by === 'reverse' ? byTime(-1) : by === 'place'
    ? Object.keys(places).sort((a, b) => byName(places[a].name, places[b].name)).map(k => [places[k].name, items.filter(i => i.place === k)])
    : FILTERS.slice(1).map(([k, n]) => [n, items.filter(i => matches(i, k)).sort((a, b) => byName(places[a.place].name, places[b.place].name))]);
  panel.innerHTML = bar('') + `<div class="body"><h2>Master list</h2><div class="sort" role="group" aria-label="Sort by">${SORTS.map(([k, n]) => `<button type="button" data-sort="${k}" aria-pressed="${by === k}">${n}</button>`).join('')}</div>` + groups.filter(g => g[1].length).map(([n, L]) => `<section><h3>${esc(n)}<span>${L.length}</span></h3><ul class="rows">${L.map(it => row(it, by === 'place' ? it.org || kindName(it) : places[it.place].name)).join('')}</ul></section>`).join('') + '</div>'; reveal(); if (focus) panel.querySelector(`[data-sort=${by}]`).focus();
}
function showItem(it, back) {
  let media = '';
  if (it.youtube) media = `<button type="button" class="media play${it.short ? ' short' : ''}" data-yt="${it.youtube}" aria-label="Play video"><img src="${thumb(it)}" alt=""></button>`;
  else if (it.img && !it.link) media = `<div class="media doc"><img src="${it.img}" alt="${esc(it.org || '')}"></div>`;
  else if (it.img && !it.gallery) media = `<a class="media doc" href="${it.link}" target="_blank" rel="noopener" tabindex="-1"><img src="${it.img}" alt=""></a>`;
  const go = it.link ? `<a class="go" href="${it.link}" target="_blank" rel="noopener">${/docs\.google/.test(it.link) ? 'Open the document' : /\.pdf$/.test(it.link) ? 'Open the PDF' : /instagram/.test(it.link) ? 'Open Instagram' : /linkedin/.test(it.link) ? 'Open LinkedIn' : 'Open the page'}</a>` : '';
  panel.innerHTML = bar(back ? (master ? 'Master list' : places[it.place].name) : '', back) + `<div class="body">${media}<h2>${titleHTML(it.title)}</h2><p class="meta">${it.org ? `<span>${esc(it.org)}</span>` : ''}${it.when ? `<span>${esc(it.when)}</span>` : ''}<span>${esc(places[it.place].name)}</span><span><i class="dot" style="--c:${KIND[it.kind][1]}"></i>${kindName(it)}</span></p>${textHTML(it.text)}${go}${it.gallery ? `<div class="gallery">${it.gallery.map(g => `<img src="${g}" alt="" loading="lazy">`).join('')}</div>` : ''}</div>`; reveal();
}
function reveal() { panel.classList.toggle('auto', !!auto); panel.setAttribute('aria-live', auto ? 'off' : 'polite'); if (auto) { panel.classList.add('open'); panel.inert = false; panel.scrollTop = 0; return; } if (!panel.classList.contains('open')) lastFocus = document.activeElement; panel.classList.add('open'); panel.inert = false; panel.scrollTop = 0; panel.querySelector('[data-back],[data-close]').focus({ preventScroll: true }); }
function openAuto(id) { master = null; openPlace = id; auto = { t: 0, stay: min(12, 5.5 + .55 * listFor(id).length), hold: 0 }; showList(id); }
/* the visitor reached for it: from here on it behaves like a panel they opened */
function keepOpen() { if (!auto) return; auto = null; panel.setAttribute('aria-live', 'polite'); }
for (const k of ['pointerdown', 'wheel', 'keydown', 'focusin']) panel.addEventListener(k, keepOpen, { capture: true, passive: true });
panel.addEventListener('pointermove', e => { if (auto && (e.movementX || e.movementY)) auto.hold = 3; });
function openAt(id) { auto = null; master = null; openPlace = id; showList(id); tour.pause(); tour.stopAt(id); }
function closePanel(self) { if (!openPlace) return; openPlace = master = auto = null; panel.classList.remove('open'); panel.inert = true; panel.querySelectorAll('iframe').forEach(f => f.remove()); if (self) return tour.pause(.5); (lastFocus || $('#stage')).focus?.({ preventScroll: true }); tour.pause(5); }
panel.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if ('close' in b.dataset) closePanel(); else if (b.dataset.sort) showMaster(b.dataset.sort, true); else if ('back' in b.dataset) { if (!master) showList(openPlace); else { showMaster(master); panel.scrollTop = masterY; } }
  else if (b.dataset.i) { const it = items[b.dataset.i]; if (master) { masterY = panel.scrollTop; if (filter !== 'all') setFilter('all'); openPlace = it.place; tour.pause(); tour.stopAt(it.place); } showItem(it, true); }
  else if (b.dataset.yt) { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = 'Video'; const d = document.createElement('div'); d.className = b.className.replace('play', ''); d.append(f); b.replaceWith(d); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#credits').open) { if (!$('#menu').hidden) { menu(false); $('#dots').focus(); } else closePanel(); } });

/* ── three-dot menu ── */
const menu = on => { $('#menu').hidden = !on; $('#dots').setAttribute('aria-expanded', on); };
$('#dots').onclick = () => menu($('#menu').hidden); addEventListener('pointerdown', e => { if (!e.target.closest('#menu,#dots')) menu(false); });
$('#masterBtn').onclick = () => { menu(false); openPlace = auto = null; tour.pause(); showMaster('place'); };
document.querySelectorAll('#menu input').forEach(c => { c.checked = opt[c.name]; c.onchange = () => { opt[c.name] = c.checked; applyOpt(); try { localStorage.setItem('portfolio-view', JSON.stringify(opt)); } catch {} }; });

/* ── renderer ── */
const canvas = $('#stage'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#loading').remove(); const d = document.createElement('div'); d.className = 'fallback'; d.innerHTML = items.map(i => `<a href="${i.link || (i.youtube ? 'https://youtu.be/' + i.youtube : '#')}">${esc(i.title)} (${esc(places[i.place].name)})</a>`).join(''); document.body.append(d); throw e; }
renderer.autoClear = false; let ratio = min(devicePixelRatio, 1.75); renderer.setPixelRatio(ratio);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 1, 900);
const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environment = env; scene.environmentIntensity = .4;
scene.add(new THREE.HemisphereLight('#ffd7f0', '#7a2f9a', 1.7)); const sunL = new THREE.DirectionalLight('#ffe0a8', 2.6); sunL.position.set(-30, 32, 22); scene.add(sunL); const back = new THREE.DirectionalLight('#ff5fae', 1.6); back.position.set(30, 5, -30); scene.add(back);
const land = createLandscape(scene);

/* ── globe (three-globe, the engine behind Globe.GL) ── */
window.THREE = { ...THREE };
await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/three-globe.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
const R = 100, GY = 4.2, globeRoot = new THREE.Group(), spin = new THREE.Group(); globeRoot.position.y = GY; globeRoot.scale.setScalar(.1); globeRoot.add(spin); scene.add(globeRoot);
const texL = new THREE.TextureLoader(), [earth, bump] = await Promise.all([texL.loadAsync('img/earth.jpg?v=2'), texL.loadAsync('img/bump.jpg?v=2')]); earth.colorSpace = THREE.SRGBColorSpace; earth.anisotropy = renderer.capabilities.getMaxAnisotropy();
const depth = { value: .1 };                                             // extra shade on the side of the globe away from the light
const globe = new ThreeGlobe({ animateIn: false, waitForGlobeReady: false }).globeMaterial(new THREE.MeshPhysicalMaterial({ color: '#a0a0a0', map: earth, bumpMap: bump, bumpScale: 2, roughness: .85, emissive: '#ffffff', emissiveMap: earth, emissiveIntensity: .74, envMapIntensity: .25 }))
  .showAtmosphere(false)
  .ringsData([]).ringColor(d => t => `rgba(${d.rgb},${(1 - t) ** 1.5})`).ringMaxRadius(6).ringPropagationSpeed(3).ringRepeatPeriod(900).ringAltitude(.006);
globe.globeMaterial().onBeforeCompile = s => { s.uniforms.depth = depth; s.fragmentShader = 'uniform float depth;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=1.-depth*(1.-smoothstep(-.35,.5,dot(normal,normalize((viewMatrix*vec4(-30.,32.,22.,0.)).xyz))));\n#include <opaque_fragment>'); };
spin.add(globe); { const o = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), inkHull(1.9)); o.raycast = () => {}; globeRoot.add(o); }
const dirOf = (lat, lng) => new THREE.Vector3(cos(lat * RAD) * sin(lng * RAD), sin(lat * RAD), cos(lat * RAD) * cos(lng * RAD));

/* ── pins: a stem at the true spot, one bead per item; heads nudge apart when crowded ── */
const pinGroup = new THREE.Group(); spin.add(pinGroup); const beadG = new THREE.SphereGeometry(1, 28, 20), beadM = {}, stemM = new THREE.MeshStandardMaterial({ color: '#fff4dc', roughness: .35 }), hitM = new THREE.MeshBasicMaterial({ visible: false }), pins = {};
for (const k in KIND) beadM[k] = new THREE.MeshLambertMaterial({ color: KIND[k][1], emissive: KIND[k][1], emissiveIntensity: .72 });
/* sticker outline: a white band, then an ink band, so a pin reads against any backdrop */
const whiteM = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide }), inkM = new THREE.MeshBasicMaterial({ color: '#0d0630', side: THREE.BackSide });
const outline = (geo, w, k) => [[whiteM, w], [inkM, k]].map(([m, s]) => { const o = new THREE.Mesh(geo, m); o.scale.setScalar(s); return o; });
const numSprite = n => { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#1d0b45'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.fillStyle = '#fff4dc'; x.font = '700 54px Familjen,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 48, 51); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.setScalar(4.4); return s; };
const heads = Object.entries(places).map(([id, p]) => ({ id, base: dirOf(p.lat, p.lng), d: dirOf(p.lat, p.lng) }));
{ const b = heads.find(h => places[h.id].home); b.d.add(new THREE.Vector3(.09, -.03, .03)).normalize(); b.keep = b.d.clone(); }
for (let k = 0; k < 160; k++) for (let i = 0; i < heads.length; i++) { for (let j = 0; j < i; j++) { const a = heads[i].d, b = heads[j].d, g = a.angleTo(b), m = 6.8 * RAD; if (g < m) { const v = a.clone().sub(b); if (v.lengthSq() < 1e-8) v.set(.01, .02, 0); v.setLength((m - g) * .25); a.add(v).normalize(); b.sub(v).normalize(); } } heads[i].d.lerp(heads[i].keep || heads[i].base, .012).normalize(); }
const UP = new THREE.Vector3(0, 1, 0);
for (const h of heads) { const g = new THREE.Group(), a = h.base.clone().multiplyScalar(R), b = h.d.clone().multiplyScalar(R * 1.07), L = a.distanceTo(b);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.42, .13, L, 10), stemM); stem.position.copy(a).lerp(b, .5); stem.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); const so = new THREE.Mesh(new THREE.CylinderGeometry(.85, .55, L, 10), inkM); stem.add(so); const head = new THREE.Group(); head.position.copy(b); head.quaternion.setFromUnitVectors(UP, h.d); g.add(stem, head); pinGroup.add(g);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(4.4, 10, 8), hitM); hit.position.y = 1.8; hit.userData.pin = h.id; head.add(hit); pins[h.id] = { id: h.id, g, head, hit, beads: [], on: true, s: 1, d: h.d, base: h.base }; }
const setFilter = f => { filter = f; for (const id in pins) { const p = pins[id], L = listFor(id); p.beads.forEach(b => p.head.remove(b)); p.beads = []; p.on = L.length > 0; if (!p.on) continue;
    const shown = [...new Set(L.map(i => i.kind))]; let y = 1.1; const ks = L.length <= 3 ? L.map(i => i.kind) : shown.slice(0, 4); ks.forEach((k, i) => { const m = new THREE.Mesh(beadG, beadM[k]), s = 2.05 - i * .2; m.scale.setScalar(s); m.add(...outline(beadG, 1.2, 1.4)); y += i ? s * 1.02 : 0; m.position.y = y; y += s * 1.02; p.head.add(m); p.beads.push(m); }); if (L.length > 1) { const n = numSprite(L.length); n.position.y = y + 2.3; p.head.add(n); p.beads.push(n); } }
  document.querySelectorAll('#filters button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f)); };
$('#filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; closePanel(); setFilter(b.dataset.f); tour.restart(); });

/* Boston gets the star */
const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? 1.75 : 4; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .8, bevelSize: .35, bevelThickness: .5, bevelSegments: 4 }); g.center(); return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#ffd338', emissive: '#ff9d00', emissiveIntensity: .55, metalness: .35, roughness: .2, clearcoat: 1 })); })();
{ const h = Object.values(pins).find(p => places[p.id].home), holder = new THREE.Group(); holder.position.copy(h.base).multiplyScalar(R * 1.15); holder.quaternion.setFromUnitVectors(UP, h.base); star.userData.pin = h.id; star.scale.setScalar(.95); const so = new THREE.Mesh(star.geometry, inkM); so.scale.set(1.32, 1.32, .4); so.position.z = -.35; star.add(so); holder.add(star); spin.add(holder); }

/* ── the tour's red dotted line ── */
const arms = await createArms(env);
const trailM = new THREE.ShaderMaterial({ transparent: true, uniforms: { p: { value: 0 }, n: { value: 20 }, o: { value: 1 } }, vertexShader: 'varying float x;void main(){x=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float x;uniform float p,n,o;void main(){if(x>p||fract(x*n)>.58)discard;gl_FragColor=vec4(1.,.03,.10,o);}' });
const trail = new THREE.Mesh(new THREE.BufferGeometry(), trailM); trail.visible = false; spin.add(trail);

/* ── view state: which point of the globe faces the camera ── */
const view = { lat: 24, lng: -60, vlat: 0, vlng: 0, zoom: 1, tz: 1, shift: 0 }, wrap = d => ((d + 540) % 360) - 180;
const latLng = d => ({ lat: Math.asin(clamp(d.y, -1, 1)) / RAD, lng: Math.atan2(d.x, d.z) / RAD });
const tag = $('#tag'); let hover = null;
const tour = {
  mode: 'wait', t: 0, at: null, idle: 0, seen: [], goal: null,
  ids() { return Object.values(pins).filter(p => p.on).map(p => p.id); },
  pause(extra = 11) { this.idle = extra; if (this.mode === 'stop') this.mode = 'wait'; },
  stopAt(id) { const l = latLng(pins[id].base); this.goal = { lat: clamp(l.lat, -62, 62), lng: l.lng }; if (this.mode === 'fly') { this.mode = 'wait'; trail.visible = false; } this.at = id; this.ring(id); },
  ring(id) { if (opt.still) return globe.ringsData([]); const c = new THREE.Color(KIND[listFor(id)[0]?.kind || 'job'][1]); globe.ringsData([{ lat: places[id].lat, lng: places[id].lng, rgb: [c.r, c.g, c.b].map(v => Math.pow(v, 1 / 2.2) * 255 | 0).join() }]); },
  restart() { this.seen = []; this.mode = 'wait'; this.idle = .4; this.at = null; this.goal = null; trail.visible = false; globe.ringsData([]); },
  next() { const all = this.ids(); if (all.length === 1) return all[0] === this.at ? null : all[0]; let left = all.filter(i => !this.seen.includes(i) && i !== this.at); if (!left.length) { this.seen = []; left = all.filter(i => i !== this.at); }
    const from = pins[this.at]?.base || dirOf(view.lat, view.lng); const far = left.filter(i => pins[i].base.angleTo(from) > .3); return (far.length ? far : left).sort((a, b) => pins[a].base.angleTo(from) - pins[b].base.angleTo(from))[Math.floor(Math.random() * min(3, (far.length || left.length)))]; },
  fly(to) { const from = this.at && pins[this.at].on ? this.at : null; this.goal = null; if (!from || calm) { this.stopAt(to); this.arrive(to); return; }
    const a = pins[from].base, b = pins[to].base, ang = max(a.angleTo(b), .02), alt = .06 + ang * .12, s = sin(ang); this.pt = (u, v = new THREE.Vector3()) => v.copy(a).multiplyScalar(sin((1 - u) * ang) / s).addScaledVector(b, sin(u * ang) / s).normalize().multiplyScalar(R * (1.035 + alt * sin(PI * u)));
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => this.pt(i / 59))); trail.geometry.dispose(); trail.geometry = new THREE.TubeGeometry(curve, 160, .55, 8); trailM.uniforms.n.value = Math.round(ang * R / 3.6); trailM.uniforms.o.value = 1; trail.visible = true; this.dur = 2.6 + ang * 2.3; this.to = to; this.t = 0; this.mode = 'fly'; globe.ringsData([]); },
  arrive(id) { this.at = id; this.seen.push(id); this.mode = 'stop'; this.t = 0; this.ring(id); },
  update(dt) {
    if (opt.still || !$('#menu').hidden || $('#credits').open) return;
    if (auto) { if (auto.hold > 0) { auto.hold -= dt; return; } auto.t += dt; const room = panel.scrollHeight - panel.clientHeight; if (room > 4 && !calm) panel.scrollTop = room * ease((auto.t - 2) / (auto.stay - 3.2)); if (auto.t > auto.stay) closePanel(true); return; }
    if (openPlace) return; if (this.idle > 0) { this.idle -= dt; if (this.mode !== 'fly') return; }
    this.t += dt; if (this.mode === 'wait') { const n = this.next(); if (n) this.fly(n); else this.idle = 3; }
    else if (this.mode === 'fly') { const u = ease(this.t / this.dur); trailM.uniforms.p.value = u; if (!drag && this.idle <= 0) this.goal = latLng(this.pt(min(1, u + .06)).normalize()); if (this.t >= this.dur) { this.idle <= 0 ? this.arrive(this.to) : (this.mode = 'wait', this.at = this.to); } }
    else if (this.mode === 'stop' && this.t > (this.seen.length > 1 ? .9 : 3)) openAuto(this.at);
  },
};

/* ── pointer: drag to spin, pinch or wheel to zoom, click to poke things ── */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(9, 9), pts = new Map(); let drag = false, grabbed = 'globe', moved = 0, pinch = 0; const mouse = { x: 0, y: 0 };
const ndc = e => ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
const globeHit = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), hitM); globeRoot.add(globeHit);
function pick() {
  ray.setFromCamera(ptr, arms.cam); const a = !opt.hands && ray.intersectObjects(arms.hits, false)[0]; if (a) return { arm: a.object.userData.arm };
  ray.setFromCamera(ptr, camera); const H = ray.intersectObjects([globeHit, star, ...Object.values(pins).filter(p => p.on).map(p => p.hit), ...(opt.scene ? [] : land.clickable)], false).filter(h => !(h.object === star && !pins[star.userData.pin].on))[0]; if (!H) return null;
  if (H.object.userData.pin) return { pin: H.object.userData.pin }; if (H.object === globeHit) return { globe: true }; return { react: H.object.userData.react, hit: H };
}
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) { ndc(e); const h = pick(); grabbed = opt.scene || (h && !h.react) ? 'globe' : 'scene'; } drag = true; moved = 0; pinch = 0; view.vlat = view.vlng = 0; });
canvas.addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; ndc(e); const q = pts.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.tz = clamp(view.tz * pinch / d, .5, 1.25); pinch = d; moved = 99; return; }
  moved += abs(dx) + abs(dy); if (moved < 7) return; canvas.classList.add('drag'); if (auto) closePanel(); tour.goal = null; tour.pause(); const k = .2 * view.zoom * 800 / innerHeight; let a = -dx * k, b = dy * k;
  /* whatever was grabbed follows the finger. The scenery is on the far side of the pivot, so it turns the other way, and at its own scale */
  if (grabbed === 'scene') { const q = 50 / innerHeight; a = dx * q; b = -dy * min(k * 2, q / land.slope(view.lat)); }
  view.lng += a; view.lat = clamp(view.lat + b, -86, 86); view.vlng = a * 60; view.vlat = b * 60; });
const up = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) { pinch = 0; return; } drag = false; canvas.classList.remove('drag'); if (moved >= 7 || e.type === 'pointercancel') return; ndc(e); const h = pick();
  if (h?.pin) openAt(h.pin); else if (h && 'arm' in h) { arms.arms[h.arm].act === 'idle' ? arms.cheers() : 0; } else if (h?.react) h.react(h.hit); else if (openPlace) closePanel(); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => ptr.set(9, 9));
canvas.addEventListener('wheel', e => { e.preventDefault(); view.tz = clamp(view.tz * exp(e.deltaY * .0012), .5, 1.25); tour.pause(6); }, { passive: false });
canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [0, -12], ArrowRight: [0, 12], ArrowUp: [10, 0], ArrowDown: [-10, 0] }[e.key]; if (k) { tour.pause(); tour.goal = { lat: clamp(view.lat + k[0], -86, 86), lng: view.lng + k[1] }; } else if (e.key === 'Enter') { const l = dirOf(view.lat, view.lng), c = tour.ids().sort((a, b) => pins[a].base.angleTo(l) - pins[b].base.angleTo(l))[0]; if (c) openAt(c); } });

let W = 0, Hh = 0, baseD = 44;
const resize = () => { W = innerWidth; Hh = innerHeight; renderer.setSize(W, Hh, false); camera.aspect = W / Hh; baseD = max(43, 11.6 / (Math.tan(19 * RAD) * camera.aspect)); arms.resize(W, Hh); }; addEventListener('resize', resize); resize();

const plain = new THREE.Color('#33206b');
function applyOpt() { if (opt.still) keepOpen(); land.root.visible = !opt.scene; scene.background = opt.scene ? plain : null; if (opt.still) { tour.mode = 'wait'; trail.visible = false; tour.goal = openPlace ? tour.goal : null; view.vlat = view.vlng = 0; globe.ringsData([]); } }

/* loaded: the layers snap back together, then the name flies up to its place in the corner */
function arrive() {
  const L = $('#loading'), name = $('.name'), h1 = $('h1'), snap = calm ? 0 : 380, fly = calm ? 0 : 700;
  for (const s of name.children) { const from = getComputedStyle(s).transform; s.style.animation = 'none'; if (snap) s.animate([{ transform: from }, { transform: 'scale(1.03,.95)', offset: .7 }, { transform: 'none' }], { duration: snap, easing: 'ease-in' }); }
  setTimeout(() => { L.classList.add('done'); const a = name.getBoundingClientRect(), b = h1.getBoundingClientRect(), k = parseFloat(getComputedStyle(h1).fontSize) / parseFloat(getComputedStyle(name).fontSize); h1.style.visibility = 'hidden';
    if (fly) name.animate([{ transform: 'none' }, { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${k})` }], { duration: fly, easing: 'cubic-bezier(.6,0,.15,1)', fill: 'forwards' });
    setTimeout(() => { h1.style.visibility = ''; name.remove(); }, fly); setTimeout(() => L.remove(), 900); }, snap);
}

/* ── loop ── */
const starQ = new THREE.Quaternion(), starR = new THREE.Quaternion(), starE = new THREE.Euler();
const v3 = new THREE.Vector3(), camP = new THREE.Vector3(), prevP = new THREE.Vector3(); let last = performance.now(), T = 0, S = 0, slow = 0, frames = 0, hoverTick = 0, px = 0, py = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = min(.05, max(.001, raw)); T += dt; if (!opt.still) S += dt;
  if (++frames > 60 && raw < .5) { slow = slow * .97 + raw * .03; if (slow > .03 && ratio > .8) { ratio = max(.8, ratio * .82); renderer.setPixelRatio(ratio); renderer.setSize(W, Hh, false); slow = .016; frames = 0; } }
  tour.update(dt);
  if (tour.goal && !drag) { const k = 1 - exp(-dt * 2.6); view.lng += wrap(tour.goal.lng - view.lng) * k; view.lat += (tour.goal.lat - view.lat) * k; }
  else if (!drag) { view.lng += view.vlng * dt; view.lat = clamp(view.lat + view.vlat * dt, -86, 86); const f = exp(-2.6 * dt); view.vlng *= f; view.vlat *= f; }
  spin.rotation.set((view.lat - 6) * RAD, -view.lng * RAD, 0, 'XYZ');
  view.zoom += (view.tz * (openPlace ? .84 : tour.mode === 'stop' ? .93 : 1) - view.zoom) * (1 - exp(-dt * 2.2));
  px += (mouse.x - px) * .04; py += (mouse.y - py) * .04; const D = baseD * view.zoom; camera.position.set(px * 2.2, GY + 1.6 - py * 1.1, D); camera.lookAt(0, GY - 1.7 * view.zoom, 0);
  const narrow = W <= 760, tgt = openPlace ? 1 : 0; view.shift += (tgt - view.shift) * (1 - exp(-dt * 5)); camera.setViewOffset(W, Hh, narrow ? 0 : view.shift * 235, narrow ? view.shift * Hh * (panel.classList.contains('auto') ? .2 : .28) : 0, W, Hh);
  land.orbit(view.lng, view.lat, GY, D); if (!opt.scene) land.update(calm ? dt * .25 : dt, S); 
  star.quaternion.copy(star.parent.getWorldQuaternion(starQ)).invert().multiply(starR.setFromEuler(starE.set(0, sin(S * 1.6) * .7, sin(S * .9) * .12))); star.visible = pins[star.userData.pin].on;
  for (const id in pins) { const p = pins[id], s = !p.on ? 0 : id === hover ? 1.4 : id === tour.at && tour.mode !== 'fly' ? 1.28 : 1; p.s += (s - p.s) * (1 - exp(-dt * 11)); p.g.visible = p.s > .02; p.head.scale.setScalar(max(.001, p.s)); p.g.children[0].scale.set(p.s, 1, p.s); }
  if (++hoverTick % 4 === 0 && !drag && matchMedia('(hover:hover)').matches) { const h = abs(ptr.x) <= 1 ? pick() : null; hover = h?.pin || null; canvas.classList.toggle('point', !!h && !h.globe); }
  const show = hover || (!openPlace && tour.mode === 'stop' && tour.at); let vis = false;
  if (show && pins[show]?.on) { const p = pins[show]; p.head.getWorldPosition(v3); camP.copy(p.d).applyQuaternion(spin.quaternion); if (camP.z > .2) { vis = true; v3.project(camera); const key = show + filter; if (tag.dataset.k !== key) { const L = listFor(show); tag.dataset.k = key; tag.innerHTML = L.length === 1 ? `${titleHTML(L[0].title)}<small>${esc(places[show].name)}</small>` : esc(places[show].name); } tag.hidden = false; const x = clamp((v3.x + 1) / 2 * W + 22, 8, W - tag.offsetWidth - 8), y = clamp((1 - v3.y) / 2 * Hh - tag.offsetHeight - 14, 8, Hh - 90); tag.style.transform = `translate(${x}px,${y}px)`; } } if (!vis) tag.hidden = true;
  if (!opt.hands) arms.update(dt, T, calm || opt.still);
  renderer.clear(); renderer.render(scene, camera); if (!opt.hands) { renderer.clearDepth(); renderer.render(arms.scene, arms.cam); }
}
await document.fonts.ready; setFilter('all'); renderer.compile(scene, camera);
tour.at = Object.keys(places).find(k => places[k].home); { const l = latLng(pins[tour.at].base); view.lat = l.lat - 4; view.lng = l.lng - 24; tour.goal = l; tour.arrive(tour.at); } if (opt.still) tour.mode = 'wait'; applyOpt(); if (opt.still) tour.goal = latLng(pins[tour.at].base);
requestAnimationFrame(t => { last = t; frame(t); }); setTimeout(arrive, 200);
if (/^(localhost|127\.)/.test(location.hostname)) window.__dbg = { view, tour, arms, pins, land, openAt, closePanel, setFilter, renderer, camera, scene, opt, depth, auto: () => auto };
