// Noms de rues et numéros de maison : lecture des couches transportation_name et housenumber des tuiles OpenMapTiles
// (OpenFreeMap), pour que le joueur retrouve les vrais noms de sa rue. Module pur, sans import : tiles.js l'appelle
// pendant la conversion d'une tuile (dans le worker), noms-choix.js choisit ensuite les noms à montrer.

// Classes de voies dont on garde le nom (pas les voies ferrées, ferries, remontées).
export const NAMED_CLASSES = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'track', 'pedestrian', 'path', 'raceway',
]);
// Portée d'une adresse : un numéro prend la rue nommée la plus proche, à cette distance (m) au plus.
export const ADDRESS_REACH = 42;
// Écart (m) entre deux points d'ancrage d'un nom le long d'une rue.
export const ANCHOR_STEP = 12;

const cleanStreet = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 60) : '');

// Numéro de maison propre (« 12 », « 17a », « 4-6 »), ou '' s'il est illisible.
export function houseNumber(v) {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const s = String(v).replace(/\s+/g, '').slice(0, 10);
  return /^[0-9][0-9A-Za-z\-/]*$/.test(s) ? s : '';
}

// « Chemin de la Moille 12 » : la ligne d'adresse d'un bâtiment, ou '' sans adresse.
export function addressLabel(address) {
  if (!address || !address.street || !address.n) return '';
  return `${address.street} ${address.n}`;
}

function boundsOfPoints(points, pad = 0) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
  }
  return { minX: minX - pad, minZ: minZ - pad, maxX: maxX + pad, maxZ: maxZ + pad };
}

// Points d'ancrage d'un nom le long d'une ligne : un au milieu d'un tronçon court, sinon un tous les `step` mètres en
// partant d'un demi-pas. Chaque point garde la direction locale de la rue.
export function anchorsOf(points, step = ANCHOR_STEP) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  const total = cum[cum.length - 1];
  if (!(total > 4)) return [];
  const out = [];
  let seg = 0;
  for (let s = Math.min(step / 2, total / 2); s < total; s += step) {
    while (seg + 2 < cum.length && cum[seg + 1] < s) seg++;
    const a = points[seg], b = points[seg + 1];
    const len = cum[seg + 1] - cum[seg] || 1;
    const t = Math.min(1, Math.max(0, (s - cum[seg]) / len));
    out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len });
  }
  return out;
}

// Tronçons nommés d'une couche transportation_name décodée : [{ name, cls, points, bounds, anchors }].
// toLocal : conversion d'un point de tuile en mètres du jeu.
export function streetFragments(layer, toLocal) {
  const out = [];
  if (!layer) return out;
  for (const f of layer.features) {
    if (f.type !== 2) continue;
    const p = f.properties ?? {};
    const name = cleanStreet(p.name);
    if (!name || !NAMED_CLASSES.has(p.class)) continue;
    for (const part of f.geometry) {
      if (part.length < 2) continue;
      const points = part.map(toLocal);
      const anchors = anchorsOf(points);
      if (!anchors.length) continue;
      out.push({ name, cls: p.class, points, bounds: boundsOfPoints(points, 2), anchors });
    }
  }
  return out;
}

// Point d'une ligne le plus proche de (x, z) : { d, x, z }.
export function closestOnLine(points, x, z) {
  let best = Infinity, bx = 0, bz = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1];
    const vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz;
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - a.x) * vx + (z - a.z) * vz) / l2)) : 0;
    const qx = a.x + vx * t, qz = a.z + vz * t;
    const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
    if (d2 < best) { best = d2; bx = qx; bz = qz; }
  }
  return { d: Math.sqrt(best), x: bx, z: bz };
}

// Rue nommée la plus proche de (x, z) à moins de `reach` mètres : { name, d } ou null.
export function nearestStreet(fragments, x, z, reach = ADDRESS_REACH) {
  let best = null;
  for (const f of fragments) {
    const b = f.bounds;
    if (x < b.minX - reach || x > b.maxX + reach || z < b.minZ - reach || z > b.maxZ + reach) continue;
    const c = closestOnLine(f.points, x, z);
    if (c.d <= reach && (!best || c.d < best.d)) best = { name: f.name, d: c.d };
  }
  return best;
}

// Adresse d'un bâtiment : `numbers` = [{ x, z, n }] des numéros qui tombent sur lui (celui du centre en premier),
// `fragments` = rues nommées de la tuile. → { n, street } ou null.
export function addressFor(numbers, fragments, cx, cz) {
  if (!numbers.length || !fragments.length) return null;
  let pick = numbers[0], bestD = Infinity;
  for (const q of numbers) {
    const d = Math.hypot(q.x - cx, q.z - cz);
    if (d < bestD) { bestD = d; pick = q; }
  }
  const street = nearestStreet(fragments, pick.x, pick.z);
  return street ? { n: pick.n, street: street.name } : null;
}
