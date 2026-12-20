# Bâtiments suisses réels (swissBUILDINGS3D → tuiles du jeu)

OpenStreetMap ne donne la hauteur que de 0,4 % des bâtiments de Vulliens (23 % à Lausanne, 12 % à Genève) : le jeu devinait presque toutes les hauteurs et tous les toits. swisstopo publie pour chaque bâtiment la hauteur d'égout, la hauteur de faîtage et les pans du toit en 3D (swissBUILDINGS3D 3.0, données ouvertes, mention de la source « © swisstopo »). `build.py` en fait de petites tuiles que le jeu lit à côté des tuiles OpenFreeMap (`src/suisse.js`).

## Fabriquer ou étendre les tuiles

```sh
pip install fiona shapely pyproj          # Python 3.10 ou plus
python3 tools/swiss-bati/build.py --out assets/ch/bati --bbox 6.74,46.595,6.85,46.66 --fetch
```

- `--bbox lon0,lat0,lon1,lat1` : la zone à écrire (WGS84). `--fetch` télécharge, par feuille 1:25 000 qui touche la zone, la version la plus récente (STAC de swisstopo, `data.geo.admin.ch` ; les paquets nationaux de plusieurs Go ne sont pas pris). Sans `--fetch`, donner les `.gdb` déjà téléchargés. `--work dossier` garde les téléchargements d'un essai à l'autre.
- Une tuile JSON par tuile OpenFreeMap de zoom 14 : `assets/ch/bati/14/<x>/<y>.json`, plus `assets/ch/bati/index.json` (les tuiles qui existent). Relancer sur une autre zone **ajoute** à l'index.
- Une ligne par bâtiment : `[longitude×10⁶, latitude×10⁶, surface m², égout dm, faîtage dm, forme, cap°, pente°, EGID]`. Hauteurs au-dessus du pied du bâtiment. Formes : 0 plat, 1 un pan, 2 deux pans, 3 croupe, 4 autre (pans regroupés par orientation à 25° près, pans de moins de 3 m² ou de moins de 10° ignorés). Le cap du faîtage et la pente sont gardés pour plus tard : le jeu n'utilise aujourd'hui que la forme et la hauteur du faîtage.
- **Couleur du toit** : `couleurs_toits.py` (à lancer après `build.py`, qui réécrit les tuiles : `pip install numpy pillow mapbox-vector-tile`) prend les contours OpenStreetMap de chaque tuile de l'index (ceux que le jeu dessine, maisons mitoyennes comprises, que swissBUILDINGS3D regroupe parfois), relève sur l'orthophoto swissIMAGE (`couleurs.py` : tuiles WMTS Web Mercator, zoom 19, environ 0,3 m par pixel) la couleur médiane de l'emprise rétrécie de 0,6 m, sans le quart le plus sombre (ombre des pans) ni le vert (arbres qui débordent), et l'écrit sous la clé `"c"` de la tuile : `[longitude×10⁶, latitude×10⁶, surface m², 0xRRGGBB]`. À Vulliens : 5 223 contours sur 5 238. Le jeu associe chaque bâtiment à la ligne la plus proche (même règle que pour les bâtiments suisses). Les tuiles téléchargées restent dans `--work`.
- Un test (`test/suisse.test.js`) vérifie que l'index liste exactement les fichiers et que chaque ligne est plausible.

## Comment le jeu s'en sert

`tileFeatures` (src/tiles.js) associe chaque bâtiment OpenFreeMap au bâtiment suisse le plus proche (centre à moins de max(4 m, ½·√surface) et surface entre 0,45 et 2,3 fois, un seul de chaque côté ; environ 78 % des bâtiments de Vulliens, 86 à 92 % au-dessus de 60 m², les remises sous 25 m² n'y sont presque jamais). Le bâtiment associé prend la hauteur d'égout (toit à pans) ou du sommet (toit plat), et `pitchedRoof` (src/scene.js) dessine le toit réel : plat, ou à pans avec le faîtage réel. Les autres gardent la devinette d'avant, qui profite des voisins désormais renseignés. Les pâtés de « Sauver sa ville » (src/blocks.js) ne changent pas : mêmes hauteurs, mêmes logements pour tous.

Le toit prend la couleur de la photo aérienne (`roofHex` de `src/suisse.js` la ravive : saturation × 1,4 et clarté × 0,88, la photo est voilée par l'air et le relevé écarte l'ombre) à la place de la couleur de la palette de la région, sauf serre, silo et parking. `?suisse=0` coupe tout, pour comparer. Hors de Suisse, aucune requête ; en Suisse hors index, une seule (l'index, gardé en mémoire). Le bandeau des données cite « swissBUILDINGS3D et swissIMAGE © swisstopo ».

## À savoir
- Les feuilles 2017 et 2020 (ouest de Vulliens) sont plus anciennes que celles de 2023 : un bâtiment construit depuis n'y est pas, il garde la devinette.
- Toute la Suisse ferait environ 2,5 millions de bâtiments, soit plusieurs dizaines de Mo de JSON : à répartir (Pages ou autre hébergement) avant d'étendre au-delà de la zone de départ.
- Licence : swisstopo (données ouvertes, mention de la source) à confirmer ligne par ligne avant la vente du jeu.
