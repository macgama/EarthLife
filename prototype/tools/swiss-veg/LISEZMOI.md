# Arbres et haies réels (swissSURFACE3D moins swissALTI3D → tuiles du jeu)

À Vulliens, OpenStreetMap ne connaît que 55 arbres au centre du village et aucune haie : le jeu semait donc des arbres au hasard dans les parcs et des haies au hasard le long des champs. swisstopo publie la surface (swissSURFACE3D, tout ce qui dépasse du sol, pas de 0,5 m) et le relief nu (swissALTI3D) : leur différence est la hauteur de la végétation. `vegetation.py` en tire les arbres et les haies, que le jeu lit à côté des tuiles OpenFreeMap (`src/vegetation.js`).

## Fabriquer ou étendre les tuiles

```sh
pip install numpy pillow pyproj shapely scipy scikit-image tifffile imagecodecs mapbox-vector-tile   # Python 3.10 ou plus
python3 tools/swiss-veg/vegetation.py --bbox 6.77489,46.60867,6.80985,46.63315 --out assets/ch/veg --work /tmp/veg
```

- `--bbox ouest,sud,est,nord` (WGS84) : la zone, arrondie aux carrés de 1 km. Chaque carré apporte deux fichiers GeoTIFF de 13 à 17 Mo (le millésime le plus récent de chaque collection, STAC de `data.geo.admin.ch`) ; 9 carrés = 9 km², 1 min 20 s de calcul, 4 Go de mémoire. `--work` garde les téléchargements (rien dans le dépôt).
- La photo (swissIMAGE WMTS, zoom 18) sert de garde-fou : seul ce qui est **vert** est gardé (voitures, toits et murs écartés), hors des contours de bâtiments d'OpenFreeMap élargis de 1 m.
- **Arbres** : maxima locaux de la hauteur lissée (≥ 3 m, deux cimes à 2,5 m l'une de l'autre au moins), puis bassin versant pour l'étendue de chaque cime. Les arbres **dans un bois d'OpenFreeMap** (landcover « wood ») ne sont pas gardés : le jeu y sème déjà ses arbres, et le fichier serait six fois plus gros (14 400 cimes de plus à Vulliens, surtout des forêts). Conifère : cime étroite (hauteur ≥ 2,4 fois le diamètre) et sombre ; heuristique non validée, 83 conifères sur 3 067 arbres.
- **Haies** : la végétation de 1 à 5 m de haut, de moins de 4 m de large (ce qui disparaît à l'ouverture morphologique de 4,5 m : un arbre isolé reste un arbre), d'au moins 8 m de long ; une pièce tous les 2,4 m le long de l'axe (squelette), dans le cap local de l'axe. À Vulliens : 635 haies, environ 8,4 km.
- Une tuile JSON par tuile OpenFreeMap de zoom 14 : `assets/ch/veg/14/<x>/<y>.json` = `{ "t": [[lon×10⁶, lat×10⁶, hauteur dm, rayon de cime dm, 1 si conifère]], "h": [[lon×10⁶, lat×10⁶, cap°, hauteur dm]] }`, plus `assets/ch/veg/index.json` = `{ "zoom": 14, "cover": [ouest, sud, est, nord], "tiles": [...] }`. `cover` est la zone relevée, moins 12 m au bord (cimes coupées) : **relancer sur une autre zone remplace l'index** (une seule zone) ; pour étendre, relancer sur la réunion des deux zones.
- À Vulliens : 224 Ko pour 9 tuiles.

## Comment le jeu s'en sert

`src/vegetation.js` lit l'index puis la tuile (worker des tuiles, ou fil principal) et en fait des éléments du monde : arbres, pièces de haie et la zone relevée de la tuile (`vegTrees`, `vegHedges`, `cover` dans les seaux de 64 m de `world.js`). Dans la zone relevée :
- `props.js` : les arbres des **parcs** semés au hasard laissent la place aux vrais arbres, posés à leur place, à l'échelle de leur hauteur et de leur cime (`treeScale`), conifère ou feuillu selon le relevé, avec un identifiant tiré de la latitude et de la longitude (`rt…` : un arbre abattu le reste, quelle que soit l'origine du monde). Les arbres des bois d'OpenFreeMap restent semés. Un arbre sur la chaussée ou le bâtiment dessinés est écarté ; au plus 240 par morceau de 64 m (les plus hauts d'abord).
- `flore.js` : les haies du contour des champs et des parcelles inventées disparaissent ; les vraies pièces de haie (`rh…`) les remplacent, à l'échelle de leur hauteur. Les clôtures et murets inventés du contour des prés restent (aucune donnée ouverte pour les murs et les clôtures), en évitant les haies réelles.
- `?vegetation=0` coupe tout, pour comparer. Hors de la zone relevée ou de la Suisse, rien ne change et aucune requête n'est faite (une seule, l'index, en Suisse).
- Le bandeau des données cite « swissSURFACE3D, swissALTI3D, swissIMAGE © swisstopo ».

## À savoir
- Surface 2025, relief 2021, photo 2020 à 2023 : un arbre abattu ou planté entre-temps peut manquer ou rester ; la photo ne sert qu'à écarter ce qui n'est pas vert.
- Les sous-bois, la végétation basse (< 1 m), les buissons isolés de moins de 3 m ne sont pas relevés.
- Toute la Vaud ferait environ 1,6 million d'arbres hors bois (24 Mo de JSON) : hébergement à décider avant d'étendre.
- Licence : swisstopo (données ouvertes, mention de la source) à confirmer avant la vente du jeu.
