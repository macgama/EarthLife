#!/usr/bin/env python3
"""Couleur réelle des toits de TOUS les bâtiments du jeu, relevée sur l'orthophoto swissIMAGE.

build.py ne connaît que les bâtiments de swissBUILDINGS3D, qui regroupe parfois des maisons mitoyennes : le jeu, lui,
dessine les contours d'OpenStreetMap (OpenFreeMap). Ce script prend donc les contours OpenFreeMap de chaque tuile de
l'index (assets/ch/bati/index.json), relève la couleur médiane de chacun sur swissIMAGE (couleurs.py) et l'écrit dans
la tuile JSON, sous la clé "c" : [[longitude×10⁶, latitude×10⁶, surface m², 0xRRGGBB], ...] (centre du contour). Le jeu
associe chaque bâtiment à la ligne la plus proche (src/suisse.js, parseCouleurs).

Usage (Python 3.10+, pip install shapely pyproj numpy pillow mapbox-vector-tile) :
  python3 couleurs_toits.py --out ../../assets/ch/bati --work /tmp/couleurs
À lancer après build.py (qui réécrit les tuiles sans la clé "c"). Données : OpenStreetMap © contributeurs, swissIMAGE © swisstopo.
"""
import argparse, gzip, json, math, os, sys, time, urllib.error, urllib.request

TILEJSON = 'https://tiles.openfreemap.org/planet'
ZOOM = 14


def tile_bytes(template, x, y, cache, tries=6):
    path = os.path.join(cache, f'{x}-{y}.pbf')
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return open(path, 'rb').read()
    url = template.format(z=ZOOM, x=x, y=y)
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'earthlife-build/1'}), timeout=60) as r:
                data = r.read()
            if data[:2] == b'\x1f\x8b':
                data = gzip.decompress(data)
            os.makedirs(cache, exist_ok=True)
            with open(path, 'wb') as fh:
                fh.write(data)
            return data
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            time.sleep(2 * (k + 1))
    sys.exit(f'tuile OpenFreeMap {x}/{y} introuvable')


def footprints(data, x, y):
    """Contours (shapely, lon/lat) des bâtiments de la tuile dont le centre est dans la tuile elle-même."""
    import mapbox_vector_tile
    from shapely.geometry import shape
    layer = mapbox_vector_tile.decode(data, y_coord_down=True).get('building')
    if not layer:
        return []
    ext, n = layer['extent'], 2 ** ZOOM
    out = []
    for f in layer['features']:
        p = f.get('properties', {})
        if (p.get('render_min_height') or 0) > 0 or p.get('hide_3d'):
            continue
        g = shape(f['geometry'])
        for poly in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
            if poly.geom_type != 'Polygon' or poly.is_empty:
                continue
            c = poly.centroid
            if not (0 <= c.x < ext and 0 <= c.y < ext):
                continue
            def ll(px, py):
                lon = (x + px / ext) / n * 360 - 180
                lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / ext) / n))))
                return lon, lat
            ring = [ll(*pt) for pt in poly.exterior.coords]
            holes = [[ll(*pt) for pt in r.coords] for r in poly.interiors]
            from shapely.geometry import Polygon
            out.append(Polygon(ring, holes))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', required=True, help='dossier des tuiles suisses (assets/ch/bati)')
    ap.add_argument('--work', required=True, help='dossier de travail (tuiles OpenFreeMap et swissIMAGE gardées)')
    a = ap.parse_args()
    from pyproj import Transformer
    from shapely.ops import transform as shp_transform
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from couleurs import roof_colours

    index = json.load(open(os.path.join(a.out, 'index.json')))
    tj = json.load(urllib.request.urlopen(urllib.request.Request(TILEJSON, headers={'User-Agent': 'earthlife-build/1'}), timeout=60))
    template = tj['tiles'][0]
    to_lv = Transformer.from_crs(4326, 2056, always_xy=True)
    ofm_cache = os.path.join(a.work, 'ofm')
    per_tile, shapes, owners = {}, [], []
    for key in index['tiles']:
        x, y = map(int, key.split('/'))
        polys = footprints(tile_bytes(template, x, y, ofm_cache), x, y)
        per_tile[key] = []
        for poly in polys:
            lv = shp_transform(lambda lon, lat, z=None: to_lv.transform(lon, lat), poly)
            if lv.area < 4:
                continue
            shapes.append(lv)
            owners.append((key, poly.centroid, lv.area))
        print(f'  {key} : {len(polys)} contours', file=sys.stderr)
    cols = roof_colours(shapes, os.path.join(a.work, 'swissimage'))
    known = 0
    for (key, c, area), col in zip(owners, cols):
        per_tile[key].append([round(c.x * 1e6), round(c.y * 1e6), round(area), col])
        known += 1 if col else 0
    for key, rows in per_tile.items():
        x, y = key.split('/')
        path = os.path.join(a.out, str(ZOOM), x, f'{y}.json')
        doc = json.load(open(path))
        doc['c'] = sorted(rows, key=lambda r: (r[1], r[0]))
        doc['src'] = 'swissBUILDINGS3D 3.0 et swissIMAGE, swisstopo ; contours OpenStreetMap'
        with open(path, 'w') as fh:
            json.dump(doc, fh, separators=(',', ':'))
    print(f'{known} couleurs de toit sur {len(shapes)} contours dans {len(per_tile)} tuiles', file=sys.stderr)


if __name__ == '__main__':
    main()
