// Arbres et haies réels (swisstopo) : lecture des tuiles, conversion en éléments du monde, arbres et haies posés dans le jeu à la place
// de ceux d'inventés quand la zone est relevée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVeg, vegFeatures, inCover, treeScale, loadVegTuile, loadVegIndex } from '../src/vegetation.js';
import { propsForChunk } from '../src/props.js';
import { floreForChunk } from '../src/flore.js';
import { createWorldStore, addFeatures, buildPatch, chunkFeatures } from '../src/world.js';

const VULLIENS = { lat: 46.62129, lon: 6.79279 };
const square = (x0, z0, x1, z1) => [[{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]];
const area = (cls, sub, x0, z0, x1, z1) => ({ rings: square(x0, z0, x1, z1), cls, sub, bounds: { minX: x0, minZ: z0, maxX: x1, maxZ: z1 } });
const road = { points: [{ x: 0, z: 32 }, { x: 64, z: 32 }], width: 7, cls: 'minor', walkOnly: false, rail: false, bridge: false, bounds: { minX: -6, minZ: 26, maxX: 70, maxZ: 38 } };

// Tuile de Vulliens (14/8501/5787) : 3 arbres (le dernier conifère), 2 pièces de haie.
const doc = { t: [[6792703, 46619282, 53, 26, 0], [6792468, 46619299, 140, 87, 0], [6792860, 46619324, 120, 40, 1], [6792900, 46619400, 0, 0]], h: [[6792703, 46619300, 90, 23], [6792710, 46619300, 90, 23], [1, 2]] };
const cover = [6.77311, 46.60763, 6.81164, 46.63418];

test('parseVeg : degrés en millionièmes, hauteurs en dm, conifère, lignes mal formées ignorées', () => {
  const v = parseVeg(doc);
  assert.equal(v.t.length, 4); // la 4e ligne n'a que 4 champs (sans l'indicateur de conifère) : lue, conifère à 0
  assert.deepEqual(v.t[0], { lat: 46619282, lon: 6792703, h: 5.3, r: 2.6, k: 0 });
  assert.equal(v.t[2].k, 1);
  assert.equal(v.h.length, 2); // [1, 2] est ignorée
  assert.equal(v.h[0].yaw, (90 * Math.PI) / 180);
  assert.equal(v.h[0].h, 2.3);
  assert.deepEqual(parseVeg(null), { t: [], h: [] });
  assert.deepEqual(parseVeg({ t: 'x', h: [null, 'a', [1]] }), { t: [], h: [] });
});

test('vegFeatures : arbres et haies à leur place, identifiants de latitude et longitude, zone limitée à la tuile', () => {
  const veg = { cover, ...parseVeg(doc) };
  const f = vegFeatures(veg, 8501, 5787, 14, VULLIENS);
  assert.equal(f.vegTrees.length, 4);
  assert.equal(f.vegHedges.length, 2);
  const t = f.vegTrees[0];
  assert.equal(t.id, 'rt46619282_6792703');
  assert.equal(f.vegHedges[0].id, 'rh46619300_6792703');
  // Position : 0,002 ° de latitude au sud de l'origine (z vers le sud) et 0,0001 ° de longitude à l'ouest.
  assert.ok(Math.abs(t.z - (46.62129 - 46.619282) * 111194.9) < 2 && t.z > 0, `z ${t.z}`);
  assert.ok(Math.abs(t.x - (6.792703 - 6.79279) * 111194.9 * Math.cos((46.62129 * Math.PI) / 180)) < 2, `x ${t.x}`);
  assert.deepEqual(t.bounds, { minX: t.x, maxX: t.x, minZ: t.z, maxZ: t.z });
  // La zone relevée est celle de la tuile, pas celle de tout le relevé.
  assert.equal(f.cover.length, 1);
  const c = f.cover[0];
  assert.ok(c.maxX - c.minX < 2000 && c.maxX - c.minX > 1000, `largeur ${c.maxX - c.minX}`);
  assert.ok(inCover(f.cover, t.x, t.z));
  assert.ok(!inCover(f.cover, t.x + 5000, t.z));
  // Les mêmes arbres, une autre origine : mêmes identifiants (ce qui est abattu se retrouve).
  const g = vegFeatures(veg, 8501, 5787, 14, { lat: 46.5, lon: 6.7 });
  assert.deepEqual(g.vegTrees.map((x) => x.id), f.vegTrees.map((x) => x.id));
  assert.notEqual(g.vegTrees[0].x, t.x);
  // Hors relevé : rien.
  assert.deepEqual(vegFeatures(null, 8501, 5787, 14, VULLIENS), { vegTrees: [], vegHedges: [], cover: [] });
});

test('treeScale : moyenne du rapport de hauteur et de celui de la cime, bornée', () => {
  assert.ok(Math.abs(treeScale(6.5, 2.5) - 1) < 1e-9);
  assert.equal(treeScale(60, 20), 3.2);
  assert.equal(treeScale(3, 0.5), 0.45);
  assert.ok(treeScale(20, 5) > treeScale(10, 5));
});

function fakeFetch(files, log = []) {
  return async (url) => {
    log.push(url);
    const body = files[url.replace('https://x/veg/', '')];
    if (body === undefined) return { ok: false, status: 404, json: async () => { throw new Error('404'); } };
    if (body instanceof Error) throw body;
    return { ok: true, json: async () => body };
  };
}

test('loadVegTuile : hors Suisse aucune requête ; tuile absente de l\'index : null ; tuile couverte : relevé ; erreur : null', async () => {
  const base = 'https://x/veg/';
  const log = [];
  const files = { 'index.json': { zoom: 14, cover, tiles: ['8501/5787', '8501/5788'] }, '14/8501/5787.json': doc };
  const fetchImpl = fakeFetch(files, log);
  assert.equal(await loadVegTuile(8501, 5787, 14, 45.7578, 4.832, { base, fetchImpl }), null); // Lyon
  assert.deepEqual(log, []);
  assert.equal(await loadVegTuile(8501, 5787, 13, 46.62, 6.79, { base, fetchImpl }), null);
  assert.equal(await loadVegTuile(8000, 5000, 14, 46.62, 6.79, { base, fetchImpl }), null); // pas dans l'index
  const got = await loadVegTuile(8501, 5787, 14, 46.62, 6.79, { base, fetchImpl });
  assert.deepEqual(got.cover, cover);
  assert.equal(got.t.length, 4);
  assert.equal(got.h.length, 2);
  // Couverte, sans fichier : zone relevée, mais ni arbre ni haie.
  const empty = await loadVegTuile(8501, 5788, 14, 46.62, 6.79, { base, fetchImpl });
  assert.deepEqual({ t: empty.t, h: empty.h }, { t: [], h: [] });
  assert.deepEqual(empty.cover, cover);
  // Réseau en panne : jamais d'exception.
  const base2 = 'https://x/veg/', fail = fakeFetch({ 'index.json': new Error('réseau') });
  assert.equal(await loadVegTuile(8501, 5787, 14, 46.62, 6.79, { base: base2 + 'b/', fetchImpl: fail }), null);
  // Index malformé : rien de couvert.
  const idx = await loadVegIndex('https://x/veg/c/', async () => ({ ok: true, json: async () => ({ zoom: 14, tiles: ['1/1'], cover: [1, 2] }) }));
  assert.equal(idx.cover, null);
  assert.equal(idx.tiles.size, 0);
});

// Un morceau de 64 m à l'origine de Vulliens avec ses éléments et le relevé donné.
function chunkWith({ areas = [], roads = [], trees = [], hedges = [], covered = true } = {}) {
  const store = createWorldStore(VULLIENS);
  const mk = (x, z, rest) => ({ x, z, ...rest, bounds: { minX: x, maxX: x, minZ: z, maxZ: z } });
  addFeatures(store, {
    buildings: [], roads, water: [], waterLines: [], areas, zones: [], pois: [],
    vegTrees: trees.map(([x, z, h, r, k], i) => mk(x, z, { id: `rt${i}`, h, r, k })),
    vegHedges: hedges.map(([x, z, yaw, h], i) => mk(x, z, { id: `rh${i}`, yaw, h })),
    cover: covered ? [{ minX: -200, maxX: 200, minZ: -200, maxZ: 200, bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 } }] : [],
  });
  return { store, patch: buildPatch(store, 0, 0), f: chunkFeatures(store, 0, 0) };
}

test('arbres réels : à leur place, à l\'échelle de leur taille, espèce relevée, identifiant du relevé', () => {
  const { store, patch, f } = chunkWith({ trees: [[10, 10, 6.5, 2.5, 0], [40, 12, 20, 5, 1], [20, 50, 2.5, 1, 0]] });
  const trees = propsForChunk(f, patch, 0, 0, 64, store.proj).trees;
  assert.equal(trees.length, 3);
  const [a, b] = ['rt0', 'rt1'].map((id) => trees.find((t) => t.id === id));
  assert.equal(a.kind, 'tree');
  assert.deepEqual([a.x, a.z], [10, 10]);
  assert.ok(Math.abs(a.s - 1) < 1e-9);
  assert.equal(a.sp, 'feuillu');
  assert.equal(b.sp, 'conifere');
  assert.ok(b.s > 2 && b.s <= 3.2);
  assert.ok(trees.every((t) => t.v >= 0 && t.v < 1 && Number.isFinite(t.yaw) && t.dark === false));
  // Reproductible.
  assert.deepEqual(propsForChunk(f, patch, 0, 0, 64, store.proj).trees, trees);
});

test('arbres réels : hors du morceau, sur la chaussée dessinée : écartés ; plafond par morceau, les plus hauts gardés', () => {
  const { store, patch, f } = chunkWith({ roads: [road], trees: [[100, 10, 8, 3, 0], [30, 32, 8, 3, 0], [30, 45, 8, 3, 0]] });
  const trees = propsForChunk(f, patch, 0, 0, 64, store.proj).trees;
  assert.deepEqual(trees.map((t) => t.id), ['rt2']);
  const many = Array.from({ length: 300 }, (_, i) => [1 + (i % 60), 1 + Math.floor(i / 60) * 12, 3 + (i % 17), 2, 0]);
  const c = chunkWith({ trees: many });
  const kept = propsForChunk(c.f, c.patch, 0, 0, 64, c.store.proj).trees;
  assert.equal(kept.length, 240);
  assert.ok(Math.min(...kept.map((t) => t.s)) >= treeScale(6, 2) - 1e-9, 'les plus bas sont écartés');
});

test('arbres de parc : inventés hors de la zone relevée, remplacés par les vrais dedans ; arbres de bois gardés', () => {
  const park = area('grass', 'park', 0, 0, 64, 64), wood = area('wood', 'forest', 0, 0, 64, 64);
  const plain = chunkWith({ areas: [park], covered: false });
  const sown = propsForChunk(plain.f, plain.patch, 0, 0, 64, plain.store.proj).trees;
  assert.ok(sown.length > 3, `parc non relevé : ${sown.length} arbres inventés`);
  const real = chunkWith({ areas: [park], trees: [[30, 20, 10, 3, 0]] });
  const only = propsForChunk(real.f, real.patch, 0, 0, 64, real.store.proj).trees;
  assert.deepEqual(only.map((t) => t.id), ['rt0']);
  const forest = chunkWith({ areas: [wood], trees: [[30, 20, 10, 3, 0]] });
  const mixed = propsForChunk(forest.f, forest.patch, 0, 0, 64, forest.store.proj).trees;
  assert.ok(mixed.length > 40 && mixed.some((t) => t.id === 'rt0'), `bois relevé : ${mixed.length}`);
  // Sans relevé, rien ne change pour le bois.
  const bare = chunkWith({ areas: [wood], covered: false });
  assert.deepEqual(propsForChunk(bare.f, bare.patch, 0, 0, 64, bare.store.proj).trees.filter((t) => !t.id.startsWith('rt')), propsForChunk(forest.f, forest.patch, 0, 0, 64, forest.store.proj).trees.filter((t) => !t.id.startsWith('rt')));
});

test('haies réelles : une pièce par point relevé, cap et hauteur du relevé ; les haies inventées du contour des champs s\'effacent', () => {
  const field = area('farmland', 'farmland', 4, 4, 60, 60);
  const base = chunkWith({ areas: [field], covered: false });
  const invented = floreForChunk(base.f, base.patch, 0, 0, 64, base.store.proj).haie;
  assert.ok(invented.length > 5, `haies inventées : ${invented.length}`);
  const real = chunkWith({ areas: [field], hedges: [[20, 20, 0.5, 2.3], [22.4, 20, 0.5, 2.3], [90, 20, 0, 2]] });
  const flore = floreForChunk(real.f, real.patch, 0, 0, 64, real.store.proj);
  assert.deepEqual(flore.haie.map((h) => h.id).sort(), ['rh0', 'rh1']);
  const h = flore.haie.find((x) => x.id === 'rh0');
  assert.equal(h.kind, 'haie');
  assert.equal(h.yaw, 0.5);
  assert.ok(Math.abs(h.s - 2.3 / 1.5) < 1e-9);
  // Sans champ ni aire du tout, les haies réelles sont tout de même posées (jardins du village).
  const bare = chunkWith({ hedges: [[20, 20, 0.5, 2.3]] });
  assert.deepEqual(floreForChunk(bare.f, bare.patch, 0, 0, 64, bare.store.proj).haie.map((x) => x.id), ['rh0']);
  // Pas de relevé : aucune pièce réelle, et le reste (clôtures, murets) est celui d'avant.
  assert.equal(base.f.vegHedges.length, 0);
});
