// Noms à poser dans la scène autour du joueur : nom des rues (tronçons de rues-noms.js, un point d'ancrage tous les 12 m)
// et lieux nommés (commerces, école, arrêts). Choix pur : lit le magasin du monde, ne dessine rien (noms-view.js).
import { chunkFeatures } from './world.js';

export const NOMS = Object.freeze({
  reach: 54,      // m : un nom entre dans la liste à cette distance du joueur…
  keep: 66,       // m : …et y reste jusqu'à celle-ci (pas de clignotement au bord)
  minGap: 6,      // m : un nom de rue ne se pose pas sur le joueur lui-même
  placeReach: 42, // m : lieux nommés (entrée) …
  placeKeep: 50,  // m : … (sortie)
  streetHeight: 2.6, // m au-dessus du sol
  placeGap: 1.4,  // m au-dessus du toit pour un lieu
  perStreet: 3,   // points d'ancrage gardés par rue : l'écran n'en montre qu'un, le premier qui est dans l'image
  spacing: 14,    // m au moins entre deux de ces points
  maxPicked: 18,
});

// Chunks du magasin autour de (x, z) sur `r` mètres, chacun une fois.
function chunksAround(store, x, z, r, fn) {
  const cs = store.chunkSize;
  for (let cx = Math.floor((x - r) / cs); cx <= Math.floor((x + r) / cs); cx++) {
    for (let cz = Math.floor((z - r) / cs); cz <= Math.floor((z + r) / cs); cz++) fn(chunkFeatures(store, cx, cz));
  }
}

// → [{ key, group?, kind: 'rue' | 'lieu', text, x, z, h, d }] triés du plus proche au plus lointain.
// prev : Set des clés déjà montrées à l'appel précédent (seuil de sortie plus large que le seuil d'entrée).
export function pickNames(store, px, pz, { prev = null, max = NOMS.maxPicked, streets = true, places = true } = {}) {
  const out = [];
  const seen = new Set();
  if (streets) {
    const groups = new Map();
    chunksAround(store, px, pz, NOMS.keep, (f) => {
      for (const fr of f.streets ?? []) {
        if (seen.has(fr)) continue;
        seen.add(fr);
        const b = fr.bounds;
        if (px < b.minX - NOMS.keep || px > b.maxX + NOMS.keep || pz < b.minZ - NOMS.keep || pz > b.maxZ + NOMS.keep) continue;
        for (const a of fr.anchors) {
          const d = Math.hypot(a.x - px, a.z - pz);
          if (d < NOMS.minGap || d > NOMS.keep) continue;
          const key = `r:${fr.name}@${Math.round(a.x)},${Math.round(a.z)}`;
          if (d > (prev?.has(key) ? NOMS.keep : NOMS.reach)) continue;
          const group = `r:${fr.name}`;
          let list = groups.get(group);
          if (!list) groups.set(group, list = []);
          list.push({ key, group, kind: 'rue', text: fr.name, x: a.x, z: a.z, h: NOMS.streetHeight, d });
        }
      }
    });
    for (const list of groups.values()) {
      list.sort((a, b) => a.d - b.d);
      const kept = [];
      for (const c of list) {
        if (kept.length >= NOMS.perStreet) break;
        if (kept.every((k) => Math.hypot(k.x - c.x, k.z - c.z) >= NOMS.spacing)) kept.push(c);
      }
      for (const c of kept) out.push(c);
    }
  }
  if (places) {
    const seenP = new Set();
    chunksAround(store, px, pz, NOMS.placeKeep, (f) => {
      for (const p of f.pois ?? []) {
        if (seenP.has(p)) continue;
        seenP.add(p);
        if (!p.name || p.name === p.label) continue; // lieu sans nom propre : rien à lire
        const key = `l:${p.id}`;
        const d = Math.hypot(p.x - px, p.z - pz);
        if (d > (prev?.has(key) ? NOMS.placeKeep : NOMS.placeReach)) continue;
        const b = p.building >= 0 ? store.buildings[p.building] : null;
        out.push({ key, kind: 'lieu', text: p.name, x: p.x, z: p.z, h: (b ? b.height : 4) + NOMS.placeGap, d });
      }
    });
    for (const st of store.stops ?? []) {
      if (!st.name) continue;
      const d = Math.hypot(st.x - px, st.z - pz);
      const key = `a:${st.id}`;
      if (d > (prev?.has(key) ? NOMS.placeKeep : NOMS.placeReach)) continue;
      out.push({ key, kind: 'lieu', text: st.name, x: st.x, z: st.z, h: 3, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.length > max ? out.slice(0, max) : out;
}
