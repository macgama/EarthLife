#!/usr/bin/env python3
"""Bâtiments suisses réels pour EarthLife : swissBUILDINGS3D 3.0 (swisstopo) -> tuiles JSON compactes.

Pour chaque bâtiment : centre (WGS84), surface, hauteur d'égout, hauteur de faîtage (au-dessus du pied du bâtiment),
forme du toit (plat, un pan, deux pans, croupe, autre), cap du faîtage et pente, lus dans les pans de toit en 3D.
Une tuile JSON par tuile OpenFreeMap de zoom 14 (celles que le jeu télécharge) : assets/ch/bati/14/<x>/<y>.json,
et un index assets/ch/bati/index.json (les tuiles qui existent) pour que le jeu ne demande jamais une tuile absente.

Usage (Python 3.10+, pip install fiona shapely pyproj) :
  python3 build.py --out ../../assets/ch/bati --bbox 6.70,46.55,6.90,46.70 feuille1.gdb feuille2.gdb
  python3 build.py --out ../../assets/ch/bati --bbox 6.70,46.55,6.90,46.70 --fetch     # télécharge les feuilles (STAC)

Avec --couleurs, une dixième colonne donne la couleur réelle du toit (0xRRGGBB, 0 = inconnue), lue dans l'orthophoto
swissIMAGE (couleurs.py ; numpy et Pillow en plus).

Données : swissBUILDINGS3D 3.0 et swissIMAGE © swisstopo (données ouvertes, mention de la source). Voir LISEZMOI.md.
"""
import argparse, glob, json, math, os, re, sys, tempfile, urllib.request, zipfile
from collections import defaultdict

FORMAT = 1
ZOOM = 14
STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbuildings3d_3_0/items'

# Formes de toit (indices du fichier, lus par src/suisse.js).
FLAT, SHED, GABLE, HIP, OTHER = 0, 1, 2, 3, 4
MIN_SLOPE = 10.0       # degrés : en dessous, un pan est « plat »
MIN_PLANE_M2 = 3.0     # m² : les lucarnes et petits pans ne comptent pas dans la forme


def lonlat_tile(lon, lat, z=ZOOM):
    n = 2 ** z
    r = math.radians(lat)
    return int((lon + 180) / 360 * n), int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)


def plane_info(ring):
    """(pente en degrés, orientation de la pente en degrés depuis le nord, surface au sol m², zmin, zmax) d'un pan 3D."""
    nx = ny = nz = 0.0
    n = len(ring)
    for k in range(n):
        a, b = ring[k], ring[(k + 1) % n]
        nx += (a[1] - b[1]) * (a[2] + b[2])
        ny += (a[2] - b[2]) * (a[0] + b[0])
        nz += (a[0] - b[0]) * (a[1] + b[1])
    length = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
    nx, ny, nz = nx / length, ny / length, nz / length
    if nz < 0:
        nx, ny, nz = -nx, -ny, -nz
    slope = math.degrees(math.acos(max(-1.0, min(1.0, nz))))
    aspect = math.degrees(math.atan2(nx, ny)) % 360
    ground_area = abs(nz) * length / 2.0  # aire du pan projetée au sol (|nz| * aire réelle)
    zs = [p[2] for p in ring]
    return slope, aspect, ground_area, min(zs), max(zs)


def circ_diff(a, b):
    d = abs(a - b) % 360
    return min(d, 360 - d)


def roof_shape(planes):
    """Forme du toit d'après ses pans : (forme, cap du faîtage 0..179 depuis le nord, pente moyenne)."""
    total = sum(p[2] for p in planes)
    steep = [p for p in planes if p[0] >= MIN_SLOPE and p[2] >= MIN_PLANE_M2]
    steep_area = sum(p[2] for p in steep)
    if not steep or steep_area < 0.3 * total:
        return FLAT, 0, 0
    # Regroupe les pans par orientation (écart de 25 degrés) : un cluster = un versant.
    clusters = []
    for p in sorted(steep, key=lambda q: -q[2]):
        for c in clusters:
            if circ_diff(c['aspect'], p[1]) <= 25:
                w = c['area'] + p[2]
                c['aspect'] = (c['aspect'] * c['area'] + p[1] * p[2]) / w  # moyenne simple (écarts faibles)
                c['slope'] = (c['slope'] * c['area'] + p[0] * p[2]) / w
                c['area'] = w
                break
        else:
            clusters.append({'aspect': p[1], 'slope': p[0], 'area': p[2]})
    clusters = [c for c in clusters if c['area'] >= 0.12 * steep_area]
    slope = sum(c['slope'] * c['area'] for c in clusters) / (sum(c['area'] for c in clusters) or 1)
    if len(clusters) == 1:
        return SHED, int((clusters[0]['aspect'] + 90) % 180), round(slope)
    big = sorted(clusters, key=lambda c: -c['area'])
    opposite = circ_diff(big[0]['aspect'], big[1]['aspect']) >= 150
    ridge = int((big[0]['aspect'] + 90) % 180)
    if len(clusters) == 2 and opposite:
        return GABLE, ridge, round(slope)
    if len(clusters) in (3, 4, 5) and opposite:
        return HIP, ridge, round(slope)
    return OTHER, ridge, round(slope)


def download(bbox, workdir):
    """Télécharge, pour chaque feuille qui touche bbox, la version la plus récente (feuilles seulement, pas les paquets nationaux)."""
    url = f'{STAC}?bbox={",".join(map(str, bbox))}&limit=100'
    items = json.load(urllib.request.urlopen(url, timeout=60))['features']
    best = {}
    for it in items:
        m = re.fullmatch(r'swissbuildings3d_3_0_(\d{4})_(\d{4}-\d{2})', it['id'])
        if m and (m.group(2) not in best or m.group(1) > best[m.group(2)][0]):
            best[m.group(2)] = (m.group(1), it)
    paths = []
    for sheet, (year, it) in sorted(best.items()):
        asset = next((a for k, a in it['assets'].items() if k.endswith('.gdb.zip')), None)
        if not asset:
            continue
        zpath = os.path.join(workdir, f'{sheet}-{year}.zip')
        if not os.path.exists(zpath):
            print(f'  télécharge {sheet} ({year})', file=sys.stderr)
            urllib.request.urlretrieve(asset['href'], zpath)
        out = os.path.join(workdir, f'{sheet}-{year}')
        if not os.path.isdir(out):
            with zipfile.ZipFile(zpath) as z:
                z.extractall(out)
        paths += glob.glob(os.path.join(out, '*.gdb'))
    return paths


def read_sheet(gdb, bbox_lv95, to_ll):
    import fiona
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from shapely.strtree import STRtree

    def faces(geom):
        return [geom['coordinates']] if geom['type'] == 'Polygon' else list(geom['coordinates'])

    def in_box(x, y):
        return bbox_lv95[0] <= x <= bbox_lv95[2] and bbox_lv95[1] <= y <= bbox_lv95[3]

    bld = {}
    with fiona.open(gdb, layer='Building_solid') as src:
        for f in src:
            p = f['properties']
            zs = [pt[2] for face in faces(f['geometry']) for ring in face[:1] for pt in ring]
            if not zs:
                continue
            bld[p['UUID']] = {'p': p, 'zmin': min(zs)}
    foot = defaultdict(list)
    with fiona.open(gdb, layer='Floor') as src:
        for f in src:
            u = f['properties']['UUID']
            if u not in bld:
                continue
            for face in faces(f['geometry']):
                try:
                    poly = Polygon([(a[0], a[1]) for a in face[0]])
                except Exception:
                    continue
                if poly.is_valid and poly.area > 0:
                    foot[u].append(poly)
    uuids, shapes = [], []
    for u, polys in foot.items():
        shape = unary_union(polys)
        if shape.is_empty or shape.geom_type not in ('Polygon', 'MultiPolygon'):
            continue
        c = shape.centroid
        if not in_box(c.x, c.y):
            continue
        uuids.append(u)
        shapes.append(shape)
    tree = STRtree(shapes)
    planes = defaultdict(list)
    with fiona.open(gdb, layer='Roof') as src:
        for f in src:
            for face in faces(f['geometry']):
                ring = [(a[0], a[1], a[2]) for a in face[0]]
                if len(ring) < 4:
                    continue
                try:
                    pt = Polygon([(a[0], a[1]) for a in ring]).representative_point()
                except Exception:
                    continue
                if not in_box(pt.x, pt.y):
                    continue
                for j in tree.query(pt):
                    if shapes[j].buffer(1.0).contains(pt):
                        planes[uuids[j]].append(plane_info(ring))
                        break
    out = []
    for u, shape in zip(uuids, shapes):
        b = bld[u]
        p = b['p']
        pl = planes.get(u, [])
        if not pl or p.get('DACH_MAX') is None:
            continue
        ground = p.get('GELAENDEPUNKT') or b['zmin']
        ridge_alt = p['DACH_MAX']
        eave_alt = p['DACH_MIN'] if p.get('DACH_MIN') is not None else ridge_alt
        c = shape.centroid
        lon, lat = to_ll(c.x, c.y)
        kind, az, slope = roof_shape(pl)
        eave = max(2.0, eave_alt - ground)
        ridge = max(eave, ridge_alt - ground)
        out.append({
            'lon': lon, 'lat': lat, 'area': shape.area, 'eave': eave, 'ridge': ridge,
            'kind': kind, 'az': az, 'slope': slope, 'egid': p.get('EGID') or 0, 'shape': shape,
        })
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', required=True, help='dossier de sortie (assets/ch/bati)')
    ap.add_argument('--bbox', required=True, help='lon0,lat0,lon1,lat1 (WGS84) : seuls les bâtiments de ce rectangle sont gardés')
    ap.add_argument('--fetch', action='store_true', help='télécharge les feuilles swissBUILDINGS3D qui touchent la zone (STAC)')
    ap.add_argument('--work', default=None, help='dossier des téléchargements (défaut : temporaire)')
    ap.add_argument('--couleurs', action='store_true', help='ajoute la couleur réelle du toit (orthophoto swissIMAGE, couleurs.py)')
    ap.add_argument('--images', default=None, help='dossier des tuiles swissIMAGE téléchargées (défaut : <work>/swissimage)')
    ap.add_argument('gdb', nargs='*', help='feuilles .gdb déjà téléchargées')
    a = ap.parse_args()
    from pyproj import Transformer
    lon0, lat0, lon1, lat1 = map(float, a.bbox.split(','))
    to_lv = Transformer.from_crs(4326, 2056, always_xy=True)
    to_wgs = Transformer.from_crs(2056, 4326, always_xy=True)
    xa, ya = to_lv.transform(lon0, lat0)
    xb, yb = to_lv.transform(lon1, lat1)
    box = (min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb))
    gdbs = list(a.gdb)
    if a.fetch:
        work = a.work or tempfile.mkdtemp(prefix='swiss-bati-')
        os.makedirs(work, exist_ok=True)
        gdbs += download((lon0, lat0, lon1, lat1), work)
    if not gdbs:
        sys.exit('Aucune feuille : donne des .gdb ou --fetch.')
    tiles = defaultdict(list)
    seen = set()
    for g in gdbs:
        print(f'  lit {os.path.basename(os.path.dirname(g)) or g}', file=sys.stderr)
        for r in read_sheet(g, box, lambda x, y: to_wgs.transform(x, y)):
            key = (round(r['lon'], 5), round(r['lat'], 5))  # deux feuilles voisines peuvent répéter un bâtiment du bord
            if key in seen:
                continue
            seen.add(key)
            tiles[lonlat_tile(r['lon'], r['lat'])].append(r)
    if a.couleurs:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from couleurs import roof_colours
        recs = [r for lst in tiles.values() for r in lst]
        cache = a.images or os.path.join(a.work or tempfile.mkdtemp(prefix='swiss-bati-img-'), 'swissimage')
        for r, c in zip(recs, roof_colours([r['shape'] for r in recs], cache)):
            r['col'] = c
        print(f'  couleurs de toit : {sum(1 for r in recs if r["col"])} sur {len(recs)}', file=sys.stderr)
    os.makedirs(a.out, exist_ok=True)
    index = set()
    idx_path = os.path.join(a.out, 'index.json')
    if os.path.exists(idx_path):
        index = set(json.load(open(idx_path)).get('tiles', []))
    total = 0
    for (x, y), recs in tiles.items():
        d = os.path.join(a.out, str(ZOOM), str(x))
        os.makedirs(d, exist_ok=True)
        rows = [[round(r['lon'] * 1e6), round(r['lat'] * 1e6), round(r['area']), round(r['eave'] * 10), round(r['ridge'] * 10),
                 r['kind'], r['az'], r['slope'], r['egid']] + ([r['col']] if a.couleurs else [])
                for r in sorted(recs, key=lambda r: (r['lat'], r['lon']))]
        with open(os.path.join(d, f'{y}.json'), 'w') as fh:
            json.dump({'v': FORMAT, 'src': 'swissBUILDINGS3D 3.0, swisstopo', 'b': rows}, fh, separators=(',', ':'))
        index.add(f'{x}/{y}')
        total += len(rows)
    with open(idx_path, 'w') as fh:
        json.dump({'v': FORMAT, 'z': ZOOM, 'tiles': sorted(index, key=lambda s: tuple(map(int, s.split('/'))))}, fh, separators=(',', ':'))
    print(f'{total} bâtiments dans {len(tiles)} tuiles ({len(index)} au total dans l\'index)', file=sys.stderr)


if __name__ == '__main__':
    main()
