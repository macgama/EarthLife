// Bâtiments suisses réels (chantier « Reconnaître son vrai quartier », étape 2) : hauteur d'égout, hauteur de faîtage et
// forme du toit lus dans swissBUILDINGS3D 3.0 (© swisstopo, données ouvertes, mention de la source).
// OpenStreetMap ne donne la hauteur que de 0,4 % des bâtiments de Vulliens (23 % à Lausanne) : le jeu devinait presque tout.
// Les données sont préparées hors ligne par tools/swiss-bati/build.py en une tuile JSON par tuile OpenFreeMap de zoom 14
// (assets/ch/bati/14/<x>/<y>.json) et un index des tuiles qui existent (assets/ch/bati/index.json) : le jeu ne demande
// jamais une tuile absente, et hors de Suisse il ne demande rien. Module pur (ni DOM ni THREE) : il tourne dans le worker
// des tuiles. Sans tuile suisse, ou si un bâtiment n'y trouve pas son pareil, le jeu garde la hauteur et le toit d'avant.

export const SUISSE = Object.freeze({
  zoom: 14,
  // Rectangle qui englobe la Suisse et le Liechtenstein (sud, nord, ouest, est) : hors de lui, aucune requête.
  bbox: Object.freeze({ minLat: 45.78, maxLat: 47.86, minLon: 5.92, maxLon: 10.56 }),
  format: 1,
});

// Formes de toit (mêmes indices que build.py).
export const TOIT = Object.freeze({ PLAT: 0, UN_PAN: 1, DEUX_PANS: 2, CROUPE: 3, AUTRE: 4 });

// Un bâtiment suisse se reconnaît à son centre (au plus MATCH.minDist m, ou la moitié de la racine de la surface) et à sa
// surface (swisstopo compte le débord du toit : environ 1,25 fois celle d'OpenStreetMap).
export const MATCH = Object.freeze({ minDist: 4, ratioMin: 0.45, ratioMax: 2.3 });
// Pente maximale d'un toit rendue par le jeu : au-delà, le faîtage dépasserait les clochers de la région.
export const RISE_MAX = 9;
export const RISE_MIN = 0.8;

export function inSuisse(lat, lon) {
  const b = SUISSE.bbox;
  return lat >= b.minLat && lat <= b.maxLat && lon >= b.minLon && lon <= b.maxLon;
}

// Lit une tuile JSON de build.py : { v, b: [[lon×1e6, lat×1e6, surface m², égout dm, faîtage dm, forme, cap°, pente°, egid]] }.
// Un fichier d'une autre version ou abîmé donne une liste vide : le jeu retombe sur l'ancien dessin.
export function parseSuisse(json) {
  if (!json || json.v !== SUISSE.format || !Array.isArray(json.b)) return [];
  const out = [];
  for (const r of json.b) {
    if (!Array.isArray(r) || r.length < 8) continue;
    const [lon, lat, area, eave, ridge, kind, az, slope, egid = 0] = r;
    if (![lon, lat, area, eave, ridge, kind, az, slope].every(Number.isFinite)) continue;
    if (area <= 0 || eave <= 0 || ridge < eave || kind < 0 || kind > 4) continue;
    out.push({ lat: lat / 1e6, lon: lon / 1e6, area, eave: eave / 10, ridge: ridge / 10, kind, az, slope, egid });
  }
  return out;
}

// Couleurs de toit d'une tuile (clé "c" de couleurs_toits.py) : [[lon×1e6, lat×1e6, surface m², 0xRRGGBB]] → [{ lat, lon, area, col }].
// Une couleur 0 (inconnue) ou invalide est ignorée.
export function parseCouleurs(json) {
  if (!json || json.v !== SUISSE.format || !Array.isArray(json.c)) return [];
  const out = [];
  for (const r of json.c) {
    if (!Array.isArray(r) || r.length < 4) continue;
    const [lon, lat, area, col] = r;
    if (![lon, lat, area, col].every(Number.isFinite) || area <= 0 || !Number.isInteger(col) || col <= 0 || col > 0xffffff) continue;
    out.push({ lat: lat / 1e6, lon: lon / 1e6, area, col });
  }
  return out;
}

// Hauteur de jeu et toit d'un bâtiment suisse : { h, roof }. Toit plat ou à un pan : le bâtiment monte jusqu'en haut
// (un pan : à mi-pente) et le jeu dessine un toit plat ; sinon le mur monte à l'égout et `rise` est la hauteur du faîtage
// au-dessus de lui. `kind` garde la forme réelle (croupe : toit à quatre pans).
export function swissLook(rec) {
  const pitched = rec.kind === TOIT.DEUX_PANS || rec.kind === TOIT.CROUPE || rec.kind === TOIT.AUTRE;
  if (!pitched) {
    const top = rec.kind === TOIT.UN_PAN ? (rec.eave + rec.ridge) / 2 : rec.ridge;
    return { h: Math.max(2.5, top), roof: { kind: rec.kind, rise: 0, az: rec.az, slope: rec.slope } };
  }
  const rise = Math.min(RISE_MAX, Math.max(RISE_MIN, rec.ridge - rec.eave));
  return { h: Math.max(2.5, rec.eave), roof: { kind: rec.kind, rise, az: rec.az, slope: rec.slope } };
}

// Couleur de jeu d'un toit relevé sur l'orthophoto (0xRRGGBB → '#rrggbb') : la photo aérienne est voilée par l'air et
// l'ombre des pans (écartée au relevé, ce qui éclaircit la médiane), on ravive la teinte (saturation × SAT) et on assombrit
// un peu (clarté × DARK) : le jeu éclaire déjà chaque pan.
const SAT = 1.4, DARK = 0.88;
export function roofHex(col) {
  const r = ((col >> 16) & 255) / 255, g = ((col >> 8) & 255) / 255, b = (col & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l0 = (mx + mn) / 2, d = mx - mn;
  let h = 0, sat = 0;
  if (d > 1e-9) {
    sat = d / (1 - Math.abs(2 * l0 - 1));
    if (mx === r) h = ((g - b) / d + 6) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  }
  const l = l0 * DARK, s2 = Math.min(1, sat * SAT), c = (1 - Math.abs(2 * l - 1)) * s2, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  const hex = (v) => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
  return `#${hex(r1)}${hex(g1)}${hex(b1)}`;
}

// Associe chaque bâtiment OpenFreeMap (items : { cx, cz, area, minHeight, hide }) à un bâtiment suisse (records de
// parseSuisse), le plus proche d'abord, un seul de chaque côté. Rend un tableau parallèle à items (enregistrement ou null).
// toLocal(lat, lon) -> { x, z } : mètres du jeu. Les pièces de bâtiment surélevées ou masquées ne sont jamais associées.
export function matchSuisse(items, records, toLocal) {
  const out = new Array(items.length).fill(null);
  if (!items.length || !records.length) return out;
  const cell = 24;
  const grid = new Map();
  const pts = records.map((r) => toLocal(r.lat, r.lon));
  for (let i = 0; i < records.length; i++) {
    const k = `${Math.floor(pts[i].x / cell)},${Math.floor(pts[i].z / cell)}`;
    const list = grid.get(k);
    if (list) list.push(i); else grid.set(k, [i]);
  }
  const pairs = [];
  for (let n = 0; n < items.length; n++) {
    const it = items[n];
    if (it.hide || (it.minHeight ?? 0) > 0 || !(it.area > 0)) continue;
    const tol = Math.max(MATCH.minDist, 0.5 * Math.sqrt(it.area));
    const gx = Math.floor(it.cx / cell), gz = Math.floor(it.cz / cell), reach = Math.ceil(tol / cell);
    for (let i = gx - reach; i <= gx + reach; i++) {
      for (let j = gz - reach; j <= gz + reach; j++) {
        for (const r of grid.get(`${i},${j}`) ?? []) {
          const d = Math.hypot(pts[r].x - it.cx, pts[r].z - it.cz);
          const ratio = records[r].area / it.area;
          if (d <= tol && ratio >= MATCH.ratioMin && ratio <= MATCH.ratioMax) pairs.push([d, n, r]);
        }
      }
    }
  }
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const taken = new Uint8Array(records.length);
  for (const [, n, r] of pairs) {
    if (out[n] || taken[r]) continue;
    out[n] = records[r];
    taken[r] = 1;
  }
  return out;
}

// ---------- Téléchargement (worker ou fil principal) ----------

const indexPromises = new Map();

// Adresse du dossier des tuiles suisses, à côté de src/ (jeu publié : assets/ch/bati/ à la racine du site).
export function suisseBase() {
  return new URL('../assets/ch/bati/', import.meta.url).href;
}

// Index des tuiles qui existent ({ "x/y" }), lu une fois par page ou worker ; absent ou illisible : aucune tuile.
export function loadSuisseIndex(base = suisseBase(), fetchImpl = globalThis.fetch) {
  let p = indexPromises.get(base);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetchImpl(`${base}index.json`);
        if (!res.ok) return new Set();
        const j = await res.json();
        return j?.v === SUISSE.format && j.z === SUISSE.zoom && Array.isArray(j.tiles) ? new Set(j.tiles) : new Set();
      } catch { return new Set(); }
    })();
    indexPromises.set(base, p);
  }
  return p;
}

// Données suisses de la tuile (x, y, z) : { b: bâtiments swissBUILDINGS3D, c: couleurs de toit swissIMAGE } (listes vides hors
// Suisse, hors index ou en cas d'erreur). `lat`, `lon` : centre de la tuile, pour ne rien demander hors de la Suisse.
// Jamais d'exception : le jeu ne dépend pas de ces données.
export async function loadSuisseTuile(x, y, z, lat, lon, { base = suisseBase(), fetchImpl = globalThis.fetch } = {}) {
  const none = { b: [], c: [] };
  if (z !== SUISSE.zoom || !inSuisse(lat, lon)) return none;
  try {
    const index = await loadSuisseIndex(base, fetchImpl);
    if (!index.has(`${x}/${y}`)) return none;
    const res = await fetchImpl(`${base}${z}/${x}/${y}.json`);
    if (!res.ok) return none;
    const json = await res.json();
    return { b: parseSuisse(json), c: parseCouleurs(json) };
  } catch { return none; }
}

// Les seuls bâtiments suisses de la tuile (voir loadSuisseTuile).
export async function loadSuisse(x, y, z, lat, lon, opts) {
  return (await loadSuisseTuile(x, y, z, lat, lon, opts)).b;
}
