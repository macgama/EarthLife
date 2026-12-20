// Noms de rues et de lieux posés dans la scène : de petites étiquettes HTML qui suivent leur point du monde à l'écran
// (comme src/flancs.js), sans appel de dessin ni texture en plus. Aucun calcul de jeu : main.js donne la liste choisie
// (noms-choix.js) et la fonction qui projette un point du monde sur l'écran.

const GAP = 6;           // px d'air entre deux étiquettes
const MARGIN = 28;       // px : une étiquette à moins de cela du bord est écartée
const HEIGHT = 20;       // px : hauteur estimée d'une étiquette
const CHAR_W = 6.4;      // px par lettre (police 11 px, condensée)
const FAR = 30;          // m : au-delà, étiquette atténuée
const AVOID_PAD = 4;     // px d'air autour des boutons et des panneaux

// Largeur estimée d'une étiquette (px), bornée comme dans la feuille de style.
export function labelWidth(text, maxW = 280) {
  return Math.min(maxW, Math.round(text.length * CHAR_W + 16));
}

// Garde, dans l'ordre (du plus proche au plus lointain), les étiquettes visibles à l'écran qui ne se recouvrent pas, une
// seule par groupe (une rue a plusieurs points d'ancrage : on montre le premier qui est dans l'image).
// items : [{ key, group?, text, d, sx, sy }] déjà projetés ; w, h : taille de l'écran (px) ; max : nombre au plus ;
// avoid : rectangles { l, t, r, b } de l'interface à laisser libres (boutons, minicarte, panneaux). → sous-liste d'items.
export function resolveLabels(items, w, h, max, maxW = 280, avoid = null) {
  const kept = [];
  for (const it of items) {
    if (kept.length >= max) break;
    if (it.sx < MARGIN || it.sx > w - MARGIN || it.sy < MARGIN + HEIGHT || it.sy > h - MARGIN) continue;
    if (it.group && kept.some((k) => k.group === it.group)) continue;
    const hw = labelWidth(it.text, maxW) / 2;
    if (avoid && avoid.some((a) => it.sx + hw > a.l - AVOID_PAD && it.sx - hw < a.r + AVOID_PAD && it.sy > a.t - AVOID_PAD && it.sy - HEIGHT < a.b + AVOID_PAD)) continue;
    let clash = false;
    for (const k of kept) {
      const kw = labelWidth(k.text, maxW) / 2;
      if (Math.abs(it.sx - k.sx) < hw + kw + GAP && Math.abs(it.sy - k.sy) < HEIGHT + GAP) { clash = true; break; }
    }
    if (!clash) kept.push(it);
  }
  return kept;
}

// root : conteneur #noms ; max : nombre d'étiquettes visibles au plus (quelques-unes de plus sont prêtes pour le fondu).
// → { update(list, project, w, h, avoid), clear() }
//   list : [{ key, kind, text, d, ... }] ; project(item) → { x, y } en px, ou null (derrière la caméra) ; w, h : écran (px) ;
//   avoid : rectangles de l'interface à laisser libres (resolveLabels).
export function createNoms(root, { max = 5 } = {}) {
  const slots = [];
  const spare = 2;
  if (root) {
    for (let i = 0; i < max + spare; i++) {
      const el = document.createElement('div');
      el.className = 'nom';
      root.append(el);
      slots.push({ el, key: '', text: '', cls: 'nom', at: '', freed: 0 });
    }
  }
  const projected = [];
  let tick = 0;
  const free = (s) => {
    if (!s.key) return;
    s.key = '';
    s.freed = tick;
    s.cls = 'nom';
    s.el.className = 'nom';
  };
  const set = (s, it) => {
    const at = `translate(${Math.round(it.sx)}px, ${Math.round(it.sy)}px) translate(-50%, -100%)`;
    if (at !== s.at) { s.at = at; s.el.style.transform = at; }
    const cls = `nom on ${it.kind === 'lieu' ? 'lieu' : 'rue'}${it.d > FAR ? ' far' : ''}`;
    if (cls !== s.cls) { s.cls = cls; s.el.className = cls; }
  };
  return {
    update(list, project, w, h, avoid = null) {
      tick++;
      projected.length = 0;
      for (const it of list) {
        const p = project(it);
        if (p) projected.push({ key: it.key, group: it.group, kind: it.kind, text: it.text, d: it.d, sx: p.x, sy: p.y });
      }
      // Une étiquette déjà affichée garde sa place : à distance presque égale, le point d'ancrage ne saute pas d'une image à l'autre.
      const shown = new Set();
      for (const s of slots) if (s.key) shown.add(s.key);
      for (const it of projected) it.rank = it.d * (shown.has(it.key) ? 0.6 : 1);
      projected.sort((a, b) => a.rank - b.rank);
      const kept = resolveLabels(projected, w, h, max, Math.min(280, w * 0.62), avoid);
      const want = new Map();
      for (const it of kept) want.set(it.key, it);
      // Étiquettes qui ne sont plus voulues : fondu.
      for (const s of slots) if (s.key && !want.has(s.key)) free(s);
      // Étiquettes déjà posées : suivent leur point.
      const placed = new Set();
      for (const s of slots) {
        if (!s.key) continue;
        placed.add(s.key);
        set(s, want.get(s.key));
      }
      // Nouvelles : un emplacement libre, le plus anciennement libéré d'abord.
      for (const it of kept) {
        if (placed.has(it.key)) continue;
        let pick = null;
        for (const s of slots) if (!s.key && (!pick || s.freed < pick.freed)) pick = s;
        if (!pick) break;
        pick.key = it.key;
        if (pick.text !== it.text) { pick.text = it.text; pick.el.textContent = it.text; }
        pick.at = '';
        set(pick, it);
      }
    },
    clear() {
      for (const s of slots) free(s);
    },
  };
}
