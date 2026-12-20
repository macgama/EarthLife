import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SUISSE, TOIT, inSuisse, parseSuisse, parseCouleurs, swissLook, matchSuisse, loadSuisse, loadSuisseTuile, loadSuisseIndex, RISE_MAX, roofHex,
} from '../src/suisse.js';
import { featuresFromBytes, tileToLonLat } from '../src/tiles.js';
import { makeProjection } from '../src/geo.js';
import { buildingsGeometry, pitchedRoof } from '../src/scene.js';

// Ligne de build.py : [lon×1e6, lat×1e6, surface, égout dm, faîtage dm, forme, cap, pente, egid].
const row = (lon, lat, area, eave, ridge, kind, az = 90, slope = 35, egid = 0) => [Math.round(lon * 1e6), Math.round(lat * 1e6), area, Math.round(eave * 10), Math.round(ridge * 10), kind, az, slope, egid];

test('inSuisse : Vulliens et Genève dedans, Lyon et Milan dehors', () => {
  assert.equal(inSuisse(46.6254, 6.7944), true);
  assert.equal(inSuisse(46.2044, 6.1432), true);
  assert.equal(inSuisse(45.7578, 4.832), false);
  assert.equal(inSuisse(45.4642, 9.19), false);
  assert.equal(inSuisse(47.37, 8.54), true);
});

test('parseSuisse : lit les lignes valides, ignore les autres, refuse une autre version', () => {
  const ok = row(6.7944, 46.6254, 120, 6.2, 10.1, TOIT.DEUX_PANS, 80, 36, 1234);
  const list = parseSuisse({ v: SUISSE.format, b: [ok, [1, 2], null, row(6.8, 46.6, -5, 6, 9, 2), row(6.8, 46.6, 50, 9, 6, 2), row(6.8, 46.6, 50, 6, 9, 9)] });
  assert.equal(list.length, 1);
  assert.deepEqual(list[0], { lat: 46.6254, lon: 6.7944, area: 120, eave: 6.2, ridge: 10.1, kind: 2, az: 80, slope: 36, egid: 1234 });
  assert.deepEqual(parseSuisse({ v: 99, b: [ok] }), []);
  assert.deepEqual(parseSuisse(null), []);
  assert.deepEqual(parseSuisse({ v: SUISSE.format }), []);
});

test('couleurs de toit : lignes valides seulement, ravivées pour le jeu', () => {
  const list = parseCouleurs({ v: SUISSE.format, c: [[6794400, 46625400, 120, 0x9a6c58], [6794400, 46625400, 120, 0], [6794400, 46625400, 120, -5], [6794400, 46625400, 120, 0x1000000], [6794400, 46625400, 0, 0x9a6c58], [1, 2], null] });
  assert.deepEqual(list, [{ lat: 46.6254, lon: 6.7944, area: 120, col: 0x9a6c58 }]);
  assert.deepEqual(parseCouleurs({ v: 99, c: [[1, 2, 3, 4]] }), []);
  assert.deepEqual(parseCouleurs({ v: SUISSE.format }), []);
  assert.deepEqual(parseCouleurs(null), []);
  // Gris : un peu plus sombre ; brun terne : plus saturé, même teinte, un peu plus sombre ; noir : inchangé.
  assert.equal(roofHex(0x808080), '#717171');
  assert.equal(roofHex(0x000000), '#000000');
  assert.equal(roofHex(0xffffff), '#e0e0e0');
  const hex = roofHex(0x9a6c58);
  const ch = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const sat = ([r, g, bl]) => { const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl); return (mx - mn) / (255 - Math.abs(mx + mn - 255)); };
  assert.ok(sat(ch(hex)) > sat(ch('#9a6c58')) * 1.2, hex);
  const light = (h) => (Math.max(...ch(h)) + Math.min(...ch(h))) / 2;
  assert.ok(Math.abs(light(hex) - light('#9a6c58') * 0.88) <= 1.5);
  // Même teinte (rapport des écarts de canaux).
  const hue = ([r, g, bl]) => Math.atan2(Math.sqrt(3) * (g - bl), 2 * r - g - bl);
  assert.ok(Math.abs(hue(ch(hex)) - hue(ch('#9a6c58'))) < 0.03);
  assert.match(roofHex(0x123456), /^#[0-9a-f]{6}$/);
});

test('swissLook : toit à pans = mur à l\'égout et faîtage au-dessus ; plat = tout en haut ; un pan = à mi-pente', () => {
  const rec = (kind, eave, ridge) => ({ kind, eave, ridge, az: 0, slope: 0 });
  const gable = swissLook(rec(TOIT.DEUX_PANS, 6, 10));
  assert.equal(gable.h, 6);
  assert.equal(gable.roof.rise, 4);
  assert.equal(swissLook(rec(TOIT.CROUPE, 6, 9.5)).roof.rise, 3.5);
  const flat = swissLook(rec(TOIT.PLAT, 12, 12.4));
  assert.equal(flat.h, 12.4);
  assert.equal(flat.roof.rise, 0);
  const shed = swissLook(rec(TOIT.UN_PAN, 3, 4));
  assert.equal(shed.h, 3.5);
  assert.equal(shed.roof.rise, 0);
  // Faîtage borné : un clocher ou une erreur de donnée ne fait pas un toit de 30 m.
  assert.equal(swissLook(rec(TOIT.DEUX_PANS, 6, 40)).roof.rise, RISE_MAX);
  assert.ok(swissLook(rec(TOIT.DEUX_PANS, 6, 6)).roof.rise >= 0.8);
  assert.ok(swissLook(rec(TOIT.PLAT, 1, 1.2)).h >= 2.5);
});

test('matchSuisse : plus proche d\'abord, un seul de chaque côté, surface et pièces surélevées contrôlées', () => {
  const toLocal = (lat, lon) => ({ x: (lon - 6.79) * 76000, z: -(lat - 46.62) * 111000 });
  const at = (x, z) => ({ lat: 46.62 - z / 111000, lon: 6.79 + x / 76000 });
  const rec = (x, z, area, extra = {}) => ({ ...at(x, z), area, eave: 6, ridge: 9, kind: 2, az: 0, slope: 30, egid: 0, ...extra });
  const items = [
    { cx: 0, cz: 0, area: 100 },            // bon voisin
    { cx: 30, cz: 0, area: 100 },           // le plus proche est à 10 m : trop loin
    { cx: 60, cz: 0, area: 100 },           // surface trop différente
    { cx: 90, cz: 0, area: 100, minHeight: 4 }, // pièce surélevée : jamais associée
    { cx: 120, cz: 0, area: 100, hide: true },  // pièce masquée
    { cx: 150, cz: 0, area: 100 }, { cx: 153, cz: 0, area: 100 }, // deux bâtiments, un seul enregistrement
  ];
  const records = [rec(1, 1, 125), rec(40, 0, 100), rec(60, 0, 400), rec(90, 0, 100), rec(120, 0, 100), rec(152, 0, 110)];
  const found = matchSuisse(items, records, toLocal);
  assert.equal(found[0], records[0]);
  assert.equal(found[1], null);
  assert.equal(found[2], null);
  assert.equal(found[3], null);
  assert.equal(found[4], null);
  // L'enregistrement est à 2 m du premier et à 1 m du second : le plus proche le prend, l'autre reste seul.
  assert.equal(found[6], records[5]);
  assert.equal(found[5], null);
  assert.deepEqual(matchSuisse([], records, toLocal), []);
  assert.deepEqual(matchSuisse(items, [], toLocal), new Array(items.length).fill(null));
});

test('loadSuisse : aucune requête hors de Suisse ni hors index ; erreurs sans exception', async () => {
  const calls = [];
  const files = {
    'https://x.test/b/index.json': { v: 1, z: 14, tiles: ['8501/5787'] },
    'https://x.test/b/14/8501/5787.json': { v: 1, b: [row(6.79, 46.62, 100, 6, 9, 2)], c: [[6790000, 46620000, 100, 0xaa5533]] },
  };
  const fetchImpl = async (url) => {
    calls.push(url);
    return url in files ? { ok: true, json: async () => files[url] } : { ok: false, status: 404, json: async () => ({}) };
  };
  const opt = { base: 'https://x.test/b/', fetchImpl };
  assert.deepEqual(await loadSuisse(1, 2, 14, 45.76, 4.83, opt), []);
  assert.equal(calls.length, 0, 'Lyon : rien demandé');
  assert.deepEqual(await loadSuisse(8502, 5787, 14, 46.62, 6.8, opt), []);
  assert.deepEqual(calls, ['https://x.test/b/index.json'], 'tuile hors index : seul l\'index est lu');
  const list = await loadSuisse(8501, 5787, 14, 46.62, 6.79, opt);
  assert.equal(list.length, 1);
  assert.equal(list[0].eave, 6);
  assert.equal(calls.filter((u) => u.endsWith('index.json')).length, 1, 'index lu une fois');
  const tuile = await loadSuisseTuile(8501, 5787, 14, 46.62, 6.79, opt);
  assert.equal(tuile.b.length, 1);
  assert.deepEqual(tuile.c, [{ lat: 46.62, lon: 6.79, area: 100, col: 0xaa5533 }]);
  assert.deepEqual(await loadSuisseTuile(1, 2, 14, 45.76, 4.83, opt), { b: [], c: [] });
  assert.deepEqual(await loadSuisse(8501, 5787, 13, 46.62, 6.79, opt), [], 'autre zoom : vide');
  // Réseau en panne : jamais d'exception.
  const broken = { base: 'https://y.test/b/', fetchImpl: async () => { throw new Error('hors ligne'); } };
  assert.deepEqual(await loadSuisse(8501, 5787, 14, 46.62, 6.79, broken), []);
  assert.equal((await loadSuisseIndex('https://y.test/b/', broken.fetchImpl)).size, 0);
});

// ---------- Dans le jeu : hauteur et toit réels à la place de la devinette ----------

const LYON = { lat: 45.7578, lon: 4.832 };
const bytes = readFileSync(new URL('./fixtures/lyon-14-8411-5844.mvt', import.meta.url));

test('tileFeatures : un bâtiment associé prend la hauteur et le toit réels, les autres gardent la devinette', () => {
  const base = featuresFromBytes(bytes, 8411, 5844, 14, LYON);
  const proj = makeProjection(LYON.lat, LYON.lon);
  const guessed = base.buildings.filter((b) => !b.heightKnown && b.minHeight === 0 && !b.hide3d && b.area >= 40);
  assert.ok(guessed.length > 5);
  const target = guessed[0];
  const ll = proj.toLatLon(target.cx, target.cz);
  const swiss = parseSuisse({ v: 1, b: [row(ll.lon, ll.lat, target.area * 1.2, 7.4, 11.1, TOIT.DEUX_PANS)] });
  const withSwiss = featuresFromBytes(bytes, 8411, 5844, 14, LYON, swiss);
  const same = withSwiss.buildings.find((b) => b.id === target.id);
  assert.equal(same.height, 7.4);
  assert.equal(same.heightKnown, true);
  assert.ok(Math.abs(same.swiss.rise - 3.7) < 1e-9, String(same.swiss.rise));
  assert.equal(same.swiss.kind, TOIT.DEUX_PANS);
  // Un seul bâtiment est associé : tous les autres gardent leur dessin d'avant (même tuile, mêmes règles).
  const changed = withSwiss.buildings.filter((b) => b.swiss);
  assert.equal(changed.length, 1);
  assert.equal(withSwiss.buildings.length, base.buildings.length);
  // Sans données suisses : sortie identique à celle d'avant.
  assert.deepEqual(featuresFromBytes(bytes, 8411, 5844, 14, LYON, []), base);
  assert.deepEqual(featuresFromBytes(bytes, 8411, 5844, 14, LYON, null), base);
});

test('tileFeatures : la couleur du toit s\'associe au contour OpenStreetMap, même sans bâtiment suisse', () => {
  const base = featuresFromBytes(bytes, 8411, 5844, 14, LYON);
  const proj = makeProjection(LYON.lat, LYON.lon);
  const [a, b] = base.buildings.filter((x) => x.minHeight === 0 && !x.hide3d && x.area >= 40);
  const at = (x) => proj.toLatLon(x.cx, x.cz);
  const c = parseCouleurs({ v: 1, c: [[Math.round(at(a).lon * 1e6), Math.round(at(a).lat * 1e6), Math.round(a.area * 1.05), 0xb05030]] });
  const withCol = featuresFromBytes(bytes, 8411, 5844, 14, LYON, { b: [], c });
  assert.equal(withCol.buildings.find((x) => x.id === a.id).roofCol, 0xb05030);
  assert.equal('roofCol' in withCol.buildings.find((x) => x.id === b.id), false);
  assert.equal(withCol.buildings.filter((x) => x.roofCol).length, 1);
  // Hauteur et toit ne changent pas : la couleur est indépendante des bâtiments suisses.
  assert.deepEqual(withCol.buildings.map((x) => [x.id, x.height]), base.buildings.map((x) => [x.id, x.height]));
});

const rect = (x0, z0, w, d) => [{ x: x0, z: z0 }, { x: x0 + w, z: z0 }, { x: x0 + w, z: z0 + d }, { x: x0, z: z0 + d }];
const house = (extra = {}) => ({ id: 'h', rings: [rect(0, 0, 12, 8)], cx: 6, cz: 4, area: 96, height: 6, minHeight: 0, use: 'house', region: 'alpes', shop: null, edges: [1, 0, 0, 0], door: null, ...extra });
const topOf = (b) => { const g = buildingsGeometry([b]), p = g.getAttribute('position'); let y = 0; for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i)); return y; };

test('toit réel : faîtage à l\'égout + hauteur réelle, plat si swisstopo dit plat, immeuble réellement à pans', () => {
  const real = house({ swiss: { kind: TOIT.DEUX_PANS, rise: 4.2, az: 0, slope: 35 } });
  assert.equal(pitchedRoof(real)?.kind, 'quad');
  assert.ok(Math.abs(topOf(real) - (6 + 4.2)) < 1e-6, String(topOf(real)));
  // Même maison sans donnée : faîtage deviné (plafonné à 3,5 m).
  assert.ok(topOf(house()) <= 6 + 3.5 + 1e-6);
  // Plat réel sur une maison qui aurait eu un toit à pans.
  assert.equal(pitchedRoof(house({ swiss: { kind: TOIT.PLAT, rise: 0, az: 0, slope: 0 } })), null);
  assert.equal(pitchedRoof(house({ swiss: { kind: TOIT.UN_PAN, rise: 0, az: 0, slope: 0 } })), null);
  // Un immeuble réellement à pans est dessiné à pans (avant : toit plat), sauf les types à toit propre.
  assert.ok(pitchedRoof(house({ use: 'apartments', height: 9, swiss: { kind: TOIT.DEUX_PANS, rise: 4, az: 0, slope: 35 } })));
  assert.equal(pitchedRoof(house({ use: 'apartments', height: 9 })), null);
  assert.equal(pitchedRoof(house({ use: 'silo', swiss: { kind: TOIT.DEUX_PANS, rise: 4, az: 0, slope: 35 } })), null);
  assert.equal(pitchedRoof(house({ height: 16, swiss: { kind: TOIT.DEUX_PANS, rise: 4, az: 0, slope: 35 } })), null);
});

// Couleur (linéaire) d'un sommet du faîtage : le plus haut du maillage.
const ridgeColour = (b) => {
  const g = buildingsGeometry([b]), p = g.getAttribute('position'), c = g.getAttribute('color');
  let top = -Infinity, at = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > top) { top = p.getY(i); at = i; }
  return [c.getX(at), c.getY(at), c.getZ(at)];
};

test('toit réel : la couleur relevée sur la photo aérienne remplace celle de la palette, sauf serre et silo', () => {
  const roof = (col, extra = {}) => house({ swiss: { kind: TOIT.DEUX_PANS, rise: 4.2, az: 0, slope: 35 }, ...(col ? { roofCol: col } : null), ...extra });
  const red = ridgeColour(roof(0xcc3322)), blue = ridgeColour(roof(0x3355cc));
  assert.ok(red[0] > 0.5 && red[0] > red[2] * 4, String(red));
  assert.ok(blue[2] > 0.4 && blue[2] > blue[0] * 3, String(blue));
  // Sans couleur : la palette de la région ; plat : la couleur s'applique aussi.
  assert.notDeepEqual(ridgeColour(roof(0)), red);
  assert.deepEqual(ridgeColour(roof(0)), ridgeColour(roof(0)));
  const flatRed = house({ swiss: { kind: TOIT.PLAT, rise: 0, az: 0, slope: 0 }, roofCol: 0xcc3322, use: 'shed', height: 3 });
  const flatPlain = house({ swiss: { kind: TOIT.PLAT, rise: 0, az: 0, slope: 0 }, use: 'shed', height: 3 });
  const sumOf = (b) => Array.from(buildingsGeometry([b]).getAttribute('color').array).reduce((m, v) => m + v, 0);
  assert.notEqual(sumOf(flatRed), sumOf(flatPlain));
  // Serre : sa matière propre.
  assert.deepEqual(ridgeColour(roof(0xcc3322, { use: 'greenhouse', look: 'greenhouse' })), ridgeColour(roof(0x3355cc, { use: 'greenhouse', look: 'greenhouse' })));
});

// ---------- Les données publiées avec le jeu ----------

test('assets/ch/bati : l\'index liste exactement les tuiles du dépôt, toutes lisibles et plausibles', async () => {
  const { readFileSync, readdirSync, existsSync } = await import('node:fs');
  const root = new URL('../assets/ch/bati/', import.meta.url);
  if (!existsSync(root)) return; // données non publiées dans cette copie
  const index = JSON.parse(readFileSync(new URL('index.json', root), 'utf8'));
  assert.equal(index.v, SUISSE.format);
  assert.equal(index.z, SUISSE.zoom);
  const onDisk = [];
  for (const x of readdirSync(new URL('14/', root))) for (const f of readdirSync(new URL(`14/${x}/`, root))) onDisk.push(`${x}/${f.replace(/\.json$/, '')}`);
  assert.deepEqual([...index.tiles].sort(), onDisk.sort());
  for (const key of index.tiles) {
    const j = JSON.parse(readFileSync(new URL(`14/${key}.json`, root), 'utf8'));
    const list = parseSuisse(j);
    assert.ok(list.length > 0, key);
    assert.equal(list.length, j.b.length, `${key} : lignes ignorées`);
    const [x, y] = key.split('/').map(Number);
    const c = tileToLonLat(x + 0.5, y + 0.5, 14);
    for (const r of list) {
      assert.ok(inSuisse(r.lat, r.lon), key);
      assert.ok(Math.abs(r.lat - c.lat) < 0.03 && Math.abs(r.lon - c.lon) < 0.03, `${key} : bâtiment hors de sa tuile`);
      assert.ok(r.eave >= 2 && r.ridge >= r.eave && r.ridge < 120 && r.area >= 3 && r.area < 20000, JSON.stringify(r));
    }
  }
});
