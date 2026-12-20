// Arbres et haies réels (swisstopo : hauteur de la végétation, swissSURFACE3D moins swissALTI3D, et vert de swissIMAGE), relevés
// hors ligne par tools/swiss-veg/vegetation.py et servis en statique dans assets/ch/veg/ : une tuile JSON par tuile
// OpenFreeMap de zoom 14, plus un index { zoom, cover: [ouest, sud, est, nord], tiles }. `cover` est la zone relevée : dedans,
// les arbres de parc et les haies de bord de champ inventés laissent la place aux vrais ; dehors rien ne change.
// Module pur (lecture et conversion), utilisé par le worker des tuiles (tile-worker.js) ou le fil principal (world.js).
import { inSuisse } from './suisse.js';
import { makeProjection } from './geo.js';

export const VEG = Object.freeze({ zoom: 14 });

// Coin nord-ouest de la tuile (x, y, z) en degrés (même formule que tiles.js tileToLonLat, sans importer tout tiles.js).
function tileCorner(x, y, z) {
  const n = 2 ** z;
  return { lon: (x / n) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI };
}

// Adresse du dossier des tuiles de végétation, à côté de src/ (jeu publié : assets/ch/veg/ à la racine du site).
export function vegBase() {
  return new URL('../assets/ch/veg/', import.meta.url).href;
}

const indexPromises = new Map();

// Index { cover, tiles } lu une fois par page ou worker ; absent ou illisible : rien de couvert.
export function loadVegIndex(base = vegBase(), fetchImpl = globalThis.fetch) {
  let p = indexPromises.get(base);
  if (!p) {
    p = (async () => {
      const none = { cover: null, tiles: new Set() };
      try {
        const res = await fetchImpl(`${base}index.json`);
        if (!res.ok) return none;
        const j = await res.json();
        const c = j?.cover;
        if (j?.zoom !== VEG.zoom || !Array.isArray(j.tiles) || !Array.isArray(c) || c.length !== 4 || !c.every(Number.isFinite)) return none;
        return { cover: c, tiles: new Set(j.tiles) };
      } catch { return none; }
    })();
    indexPromises.set(base, p);
  }
  return p;
}

// Lignes du fichier → listes d'objets (angles en radians, hauteurs et rayons en mètres). Les lignes mal formées sont ignorées.
export function parseVeg(json) {
  const ok = (r, n) => Array.isArray(r) && r.length >= n && r.slice(0, n).every(Number.isFinite);
  const rows = (k) => (Array.isArray(json?.[k]) ? json[k] : []);
  return {
    t: rows('t').filter((r) => ok(r, 4)).map((r) => ({ lat: r[1], lon: r[0], h: r[2] / 10, r: r[3] / 10, k: r[4] ? 1 : 0 })),
    h: rows('h').filter((r) => ok(r, 4)).map((r) => ({ lat: r[1], lon: r[0], yaw: (r[2] * Math.PI) / 180, h: r[3] / 10 })),
  };
}

// Végétation de la tuile (x, y, z) : { cover, t, h } ou null si la tuile n'est pas couverte (hors Suisse, hors index, erreur).
// Une tuile couverte sans arbre ni haie donne des listes vides : la zone est tout de même « relevée ».
// Jamais d'exception : le jeu ne dépend pas de ces données.
export async function loadVegTuile(x, y, z, lat, lon, { base = vegBase(), fetchImpl = globalThis.fetch } = {}) {
  if (z !== VEG.zoom || !inSuisse(lat, lon)) return null;
  try {
    const index = await loadVegIndex(base, fetchImpl);
    if (!index.cover || !index.tiles.has(`${x}/${y}`)) return null;
    const res = await fetchImpl(`${base}${z}/${x}/${y}.json`);
    const doc = res.ok ? parseVeg(await res.json()) : { t: [], h: [] };
    return { cover: index.cover, ...doc };
  } catch { return null; }
}

const point = (x, z) => ({ minX: x, maxX: x, minZ: z, maxZ: z });

// Éléments du monde (repère local de la projection de l'origine) pour la tuile (tx, ty, z) :
// { vegTrees: [{ id, x, z, h, r, k, bounds }], vegHedges: [{ id, x, z, yaw, h, bounds }], cover: [{ minX, maxX, minZ, maxZ, bounds }] }.
// La zone couverte est celle du relevé, limitée à la tuile : chaque tuile ne déclare que la sienne.
// Les identifiants naissent de la latitude et de la longitude (millionièmes de degré) : stables d'une partie à l'autre,
// quelle que soit l'origine du monde, pour mémoriser ce qui est abattu.
export function vegFeatures(veg, tx, ty, z, origin) {
  const empty = { vegTrees: [], vegHedges: [], cover: [] };
  if (!veg) return empty;
  const proj = makeProjection(origin.lat, origin.lon);
  const nw = tileCorner(tx, ty, z), se = tileCorner(tx + 1, ty + 1, z);
  const [w, s, e, n] = veg.cover;
  const a = proj.toLocal(Math.min(n, nw.lat), Math.max(w, nw.lon)), b = proj.toLocal(Math.max(s, se.lat), Math.min(e, se.lon));
  const out = { ...empty };
  if (b.x > a.x && b.z > a.z) out.cover.push({ minX: a.x, maxX: b.x, minZ: a.z, maxZ: b.z, bounds: { minX: a.x, maxX: b.x, minZ: a.z, maxZ: b.z } });
  for (const t of veg.t) {
    const p = proj.toLocal(t.lat / 1e6, t.lon / 1e6);
    out.vegTrees.push({ id: `rt${t.lat}_${t.lon}`, x: p.x, z: p.z, h: t.h, r: t.r, k: t.k, bounds: point(p.x, p.z) });
  }
  for (const t of veg.h) {
    const p = proj.toLocal(t.lat / 1e6, t.lon / 1e6);
    out.vegHedges.push({ id: `rh${t.lat}_${t.lon}`, x: p.x, z: p.z, yaw: t.yaw, h: t.h, bounds: point(p.x, p.z) });
  }
  return out;
}

// Le point (x, z) est dans une zone relevée (liste de rectangles locaux, `cover` des éléments du morceau).
export function inCover(cover, x, z) {
  for (const r of cover) if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
  return false;
}

// Échelle d'un arbre dessiné (le feuillu à l'échelle 1 : environ 6,5 m de haut et 2,5 m de rayon de cime) d'après sa hauteur et le
// rayon de sa cime relevés : la moyenne des deux rapports, bornée.
export function treeScale(h, r) {
  return Math.min(3.2, Math.max(0.45, 0.5 * (h / 6.5) + 0.5 * (r / 2.5)));
}
