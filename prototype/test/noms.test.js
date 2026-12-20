// Noms de rues, adresses et étiquettes de la scène : rues-noms.js, noms-choix.js, noms-view.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { houseNumber, addressLabel, anchorsOf, streetFragments, closestOnLine, nearestStreet, addressFor, ANCHOR_STEP } from '../src/rues-noms.js';
import { featuresFromBytes } from '../src/tiles.js';
import { createWorldStore, addFeatures } from '../src/world.js';
import { pickNames, NOMS } from '../src/noms-choix.js';
import { resolveLabels, labelWidth, createNoms } from '../src/noms-view.js';

const line = (...xz) => xz.map(([x, z]) => ({ x, z }));
const frag = (name, points) => ({ name, cls: 'minor', points, bounds: { minX: Math.min(...points.map((p) => p.x)) - 2, maxX: Math.max(...points.map((p) => p.x)) + 2, minZ: Math.min(...points.map((p) => p.z)) - 2, maxZ: Math.max(...points.map((p) => p.z)) + 2 }, anchors: anchorsOf(points) });

test('numéro de maison et ligne d’adresse', () => {
  assert.equal(houseNumber('12'), '12');
  assert.equal(houseNumber(' 17 a '), '17a');
  assert.equal(houseNumber('4-6'), '4-6');
  assert.equal(houseNumber('bis'), '');
  assert.equal(houseNumber(''), '');
  assert.equal(houseNumber(null), '');
  assert.equal(houseNumber('<b>1</b>'), '');
  assert.equal(addressLabel({ n: '12', street: 'Chemin de la Moille' }), 'Chemin de la Moille 12');
  assert.equal(addressLabel(null), '');
  assert.equal(addressLabel({ n: '3' }), '');
});

test('points d’ancrage : un au milieu d’un tronçon court, un tous les 12 m sur un long, aucun sur un bout', () => {
  assert.equal(anchorsOf(line([0, 0], [3, 0])).length, 0);
  const short = anchorsOf(line([0, 0], [10, 0]));
  assert.equal(short.length, 1);
  assert.ok(Math.abs(short[0].x - 5) < 1e-9 && short[0].dx === 1);
  assert.equal(anchorsOf(line([0, 0], [30, 0])).length, 2);
  const long = anchorsOf(line([0, 0], [100, 0], [100, 100]));
  assert.equal(long.length, 17);
  for (let i = 1; i < long.length; i++) {
    // Deux points se suivent à 12 m le long de la rue (en ligne droite sur les tronçons droits).
    if (long[i].x === long[i - 1].x || long[i].z === long[i - 1].z) assert.ok(Math.abs(Math.hypot(long[i].x - long[i - 1].x, long[i].z - long[i - 1].z) - ANCHOR_STEP) < 1e-6);
  }
});

test('tronçons nommés : classes, nom absent et parties trop courtes écartés', () => {
  const layer = {
    features: [
      { type: 2, properties: { name: 'Chemin de la Moille', class: 'track' }, geometry: [[[0, 0], [10, 0], [90, 0]]] },
      { type: 2, properties: { name: 'Ligne du Simplon', class: 'rail' }, geometry: [[[0, 0], [90, 0]]] },
      { type: 2, properties: { class: 'minor' }, geometry: [[[0, 0], [90, 0]]] },
      { type: 2, properties: { name: '  Rue   du  Lac ', class: 'minor' }, geometry: [[[0, 0]], [[0, 10], [0, 70]]] },
      { type: 1, properties: { name: 'Point', class: 'minor' }, geometry: [[[0, 0]]] },
    ],
  };
  const out = streetFragments(layer, ([x, y]) => ({ x, z: y }));
  assert.deepEqual(out.map((f) => f.name), ['Chemin de la Moille', 'Rue du Lac']);
  assert.ok(out.every((f) => f.anchors.length > 0 && f.bounds.maxX >= f.bounds.minX));
  assert.deepEqual(streetFragments(null, null), []);
});

test('rue la plus proche et adresse d’un bâtiment', () => {
  const a = frag('Route du Village', line([0, 0], [200, 0]));
  const b = frag('Chemin du Verger', line([100, 30], [100, 200]));
  assert.deepEqual(closestOnLine(a.points, 50, 10), { d: 10, x: 50, z: 0 });
  assert.equal(nearestStreet([a, b], 60, 12).name, 'Route du Village');
  assert.equal(nearestStreet([a, b], 100, 40).name, 'Chemin du Verger');
  assert.equal(nearestStreet([a, b], -60, 120), null);
  assert.deepEqual(addressFor([{ x: 60, z: 12, n: '5' }], [a, b], 60, 14), { n: '5', street: 'Route du Village' });
  // Deux numéros sur le bâtiment : celui du centre.
  assert.equal(addressFor([{ x: 80, z: 12, n: '7' }, { x: 61, z: 12, n: '5' }], [a, b], 60, 14).n, '5');
  assert.equal(addressFor([], [a], 0, 0), null);
  assert.equal(addressFor([{ x: 60, z: 300, n: '5' }], [a, b], 60, 300), null);
});

// Tuile réelle de Vulliens (VD), 17 Ko : de vrais noms de rues et de vrais numéros.
const vulliens = new Uint8Array(readFileSync(new URL('./fixtures/vulliens-14-8501-5787.mvt', import.meta.url)));
const origin = { lat: 46.62129, lon: 6.79279 };

test('tuile de Vulliens : rues nommées et adresses sur les bâtiments', () => {
  const out = featuresFromBytes(vulliens, 8501, 5787, 14, origin);
  const names = new Set(out.streets.map((s) => s.name));
  for (const n of ['Route du Village', 'Chemin de la Moille', 'Route de Moudon']) assert.ok(names.has(n), n);
  const withAddress = out.buildings.filter((b) => b.address);
  assert.ok(withAddress.length >= 60, `${withAddress.length} bâtiments avec adresse`);
  for (const b of withAddress) {
    assert.match(b.address.n, /^[0-9][0-9A-Za-z\-/]*$/);
    assert.ok(names.has(b.address.street));
  }
  assert.ok(withAddress.some((b) => b.address.street === 'Route du Village'));
  // Sans les deux couches, rien ne change pour le reste : mêmes bâtiments, sans adresse.
  assert.ok(out.buildings.length > withAddress.length);
});

function storeWith(streets, pois = [], stops = []) {
  const store = createWorldStore(origin);
  addFeatures(store, { buildings: [], roads: [], water: [], waterLines: [], areas: [], zones: [], pois, streets, stops, tracks: [] });
  return store;
}

test('choix des noms : quelques points par rue, espacés, jamais sur le joueur', () => {
  const route = frag('Route du Village', line([-300, 0], [300, 0]));
  const moille = frag('Chemin de la Moille', line([30, -10], [30, -300]));
  const store = storeWith([route, moille]);
  const list = pickNames(store, 0, 3);
  const rv = list.filter((n) => n.text === 'Route du Village');
  assert.ok(rv.length >= 2 && rv.length <= NOMS.perStreet, `${rv.length} points`);
  assert.ok(rv.every((n) => n.group === 'r:Route du Village' && n.kind === 'rue' && n.d >= NOMS.minGap && n.d <= NOMS.reach));
  for (let i = 0; i < rv.length; i++) for (let j = i + 1; j < rv.length; j++) assert.ok(Math.hypot(rv[i].x - rv[j].x, rv[i].z - rv[j].z) >= NOMS.spacing);
  assert.ok(list.some((n) => n.text === 'Chemin de la Moille'));
  assert.deepEqual(list.map((n) => n.d), [...list.map((n) => n.d)].sort((a, b) => a - b));
  // Hors de portée : rien.
  assert.deepEqual(pickNames(store, 0, 1000), []);
});

test('choix des noms : le même tronçon vu deux fois n’est gardé qu’une fois, seuil de sortie plus large', () => {
  const a = frag('Route du Village', line([-300, 0], [300, 0]));
  const store = storeWith([a, { ...a }]);
  assert.equal([...store.buckets.values()].filter((b) => b.streets.length > 1).length, 0);
  assert.equal(store.streetIds.size, 1);
  // Une rue à 60 m : hors de la portée d'entrée (54), mais gardée si elle était déjà montrée (66).
  const far = frag('Impasse de Béguena', line([-200, -60], [200, -60]));
  const s2 = storeWith([far]);
  const entering = pickNames(s2, 0, 0);
  assert.equal(entering.length, 0);
  const at = frag('x', far.points).anchors.map((a) => `r:Impasse de Béguena@${Math.round(a.x)},${Math.round(a.z)}`);
  const staying = pickNames(s2, 0, 0, { prev: new Set(at) });
  assert.ok(staying.length >= 1 && staying.every((n) => n.d > NOMS.reach && n.d <= NOMS.keep));
});

test('choix des noms : lieux nommés seulement, hauteur du bâtiment, arrêts', () => {
  const pois = [
    { id: 'pfood_1', kind: 'food', label: 'Restaurant', name: 'Café du Marché', x: 20, z: 0, building: -1 },
    { id: 'pfood_2', kind: 'food', label: 'Restaurant', name: 'Restaurant', x: 22, z: 0, building: -1 },
    { id: 'pschool_1', kind: 'school', label: 'École', name: 'École de Vulliens', x: 300, z: 0, building: -1 },
  ];
  const stops = [{ id: 's1', kind: 'bus', name: 'Vulliens, village', x: -15, z: 5 }, { id: 's2', kind: 'bus', name: '', x: -15, z: 6 }];
  const store = storeWith([], pois, stops);
  const list = pickNames(store, 0, 0);
  assert.deepEqual(list.map((n) => n.text).sort(), ['Café du Marché', 'Vulliens, village']);
  assert.ok(list.every((n) => n.kind === 'lieu'));
  assert.deepEqual(pickNames(store, 0, 0, { places: false }), []);
  assert.equal(pickNames(storeWith([frag('Route', line([-300, 0], [300, 0]))]), 0, 20, { streets: false }).length, 0);
});

test('choix des noms : au plus `max`', () => {
  const rows = [];
  for (let i = 0; i < 8; i++) rows.push(frag(`Rue ${i}`, line([-300, 12 + i * 4], [300, 12 + i * 4])));
  const store = storeWith(rows);
  assert.equal(pickNames(store, 0, 0, { max: 3 }).length, 3);
  assert.ok(pickNames(store, 0, 0).length <= NOMS.maxPicked);
});

test('étiquettes : hors écran et recouvrements écartés, les plus proches d’abord', () => {
  const item = (key, text, sx, sy, d) => ({ key, text, sx, sy, d });
  const list = [
    item('a', 'Route du Village', 200, 300, 12),
    item('b', 'Chemin de la Moille', 215, 305, 20), // recouvre a
    item('c', 'Chemin du Verger', 200, 420, 25),
    item('d', 'Hors écran', -50, 100, 30),
    item('e', 'Trop haut', 200, 5, 30),
    item('f', 'Impasse', 100, 520, 40),
  ];
  assert.deepEqual(resolveLabels(list, 400, 800, 6).map((i) => i.key), ['a', 'c', 'f']);
  assert.deepEqual(resolveLabels(list, 400, 800, 2).map((i) => i.key), ['a', 'c']);
  // Rectangles de l'interface à laisser libres : un nom qui les touche est écarté, le suivant passe.
  const hud = [{ l: 150, t: 280, r: 260, b: 320 }];
  assert.deepEqual(resolveLabels(list, 400, 800, 6, 280, hud).map((i) => i.key), ['c', 'f']);
  assert.deepEqual(resolveLabels(list, 400, 800, 6, 280, [{ l: 0, t: 0, r: 400, b: 100 }]).map((i) => i.key), ['a', 'c', 'f']);
  // Une rue a plusieurs points d'ancrage : un seul est gardé, le premier dans l'image.
  const twice = [{ ...item('g1', 'Route', 100, 300, 10), group: 'r:Route' }, { ...item('g2', 'Route', 300, 300, 20), group: 'r:Route' }, item('h', 'Autre', 300, 300, 25)];
  assert.deepEqual(resolveLabels(twice, 400, 800, 6).map((i) => i.key), ['g1', 'h']);
  assert.equal(labelWidth('A'), 22);
  assert.equal(labelWidth('x'.repeat(200)), 280);
});

function fakeDom() {
  const made = [];
  globalThis.document = { createElement: () => { const el = { className: '', style: {}, textContent: '', append() {} }; made.push(el); return el; } };
  return { root: { append() {} }, made };
}

test('vue des noms : une étiquette par nom, elle suit son point, fondu quand le nom disparaît', () => {
  const { root, made } = fakeDom();
  const noms = createNoms(root, { max: 2 });
  assert.equal(made.length, 4);
  const items = [
    { key: 'r:A', kind: 'rue', text: 'Route du Village', d: 10 },
    { key: 'l:B', kind: 'lieu', text: 'Café du Marché', d: 40 },
  ];
  const at = { 'r:A': { x: 100, y: 300 }, 'l:B': { x: 300, y: 500 } };
  noms.update(items, (n) => at[n.key], 400, 800);
  const shown = made.filter((e) => e.textContent);
  assert.deepEqual(shown.map((e) => e.textContent).sort(), ['Café du Marché', 'Route du Village']);
  const a = made.find((e) => e.textContent === 'Route du Village');
  const b = made.find((e) => e.textContent === 'Café du Marché');
  assert.match(a.className, /\bon\b.*\brue\b/);
  assert.match(b.className, /\bon\b.*\blieu\b.*\bfar\b/);
  assert.match(a.style.transform, /translate\(100px, 300px\)/);
  // L'écran bouge : la même étiquette suit, sans changer de texte ni de case.
  at['r:A'] = { x: 120, y: 310 };
  noms.update(items, (n) => at[n.key], 400, 800);
  assert.match(a.style.transform, /translate\(120px, 310px\)/);
  // Le nom de rue sort de la liste : son étiquette s'éteint, l'autre reste.
  noms.update([items[1]], (n) => at[n.key], 400, 800);
  assert.equal(a.className, 'nom');
  assert.match(b.className, /\bon\b/);
  // Derrière la caméra : rien.
  noms.update(items, () => null, 400, 800);
  assert.equal(b.className, 'nom');
  // Deux points d'ancrage d'une même rue : l'étiquette déjà posée garde sa place à distance presque égale.
  const two = [{ key: 'r:X@1', group: 'r:X', kind: 'rue', text: 'Rue X', d: 20 }, { key: 'r:X@2', group: 'r:X', kind: 'rue', text: 'Rue X', d: 19 }];
  const xy = { 'r:X@1': { x: 100, y: 300 }, 'r:X@2': { x: 250, y: 300 } };
  noms.update([two[0]], (n) => xy[n.key], 400, 800);
  const x1 = made.find((e) => e.textContent === 'Rue X');
  noms.update(two, (n) => xy[n.key], 400, 800);
  assert.match(x1.className, /\bon\b/);
  assert.match(x1.style.transform, /translate\(100px, 300px\)/);
  assert.equal(made.filter((e) => e.textContent === 'Rue X' && /\bon\b/.test(e.className)).length, 1);
  noms.clear();
  noms.update(items, (n) => at[n.key], 400, 800);
  noms.clear();
  assert.ok(made.every((e) => e.className === 'nom'));
});

test('vue des noms : sans conteneur, rien ne casse', () => {
  const noms = createNoms(null);
  noms.update([{ key: 'r:A', kind: 'rue', text: 'A', d: 3 }], () => ({ x: 100, y: 200 }), 400, 800);
  noms.clear();
});
