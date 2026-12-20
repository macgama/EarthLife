#!/usr/bin/env python3
"""Arbres et haies réels autour d'un lieu en Suisse, relevés sur la hauteur de la végétation de swisstopo.

Hauteur de la végétation = swissSURFACE3D (surface, tout ce qui dépasse du sol) moins swissALTI3D (relief nu), au pas de
0,5 m, par carrés de 1 km (STAC de data.geo.admin.ch, le millésime le plus récent de chaque carré). On ne garde que ce
qui est vert sur l'orthophoto swissIMAGE (voitures, toits, murs écartés) et hors des contours de bâtiments d'OpenFreeMap.

- Arbres : cimes repérées par maxima locaux de la hauteur lissée (hauteur ≥ 3 m), étendue de chaque cime par bassin
  versant. Les arbres dans un bois d'OpenFreeMap (landcover « wood ») ne sont pas gardés : le jeu y sème déjà ses arbres,
  et le fichier resterait énorme. Conifère : cime étroite (hauteur ≥ 2,4 fois le diamètre) et sombre.
- Haies : bandes de végétation de 1 à 5 m de haut et de moins de 4 m de large (ce qui disparaît à l'ouverture
  morphologique de 4,5 m), de 8 m de long au moins ; une pièce tous les 2,4 m le long de l'axe (squelette), avec son cap.

Sortie : <out>/14/<x>/<y>.json par tuile OpenFreeMap de zoom 14 { "t": [[lon×10⁶, lat×10⁶, hauteur dm, rayon dm, 1 si conifère]],
"h": [[lon×10⁶, lat×10⁶, cap en degrés (atan2(-dz, dx), comme `yaw` du jeu), hauteur dm]] } et <out>/index.json
{ "zoom", "cover": [ouest, sud, est, nord] (zone couverte, degrés), "tiles": ["x/y", ...] }.

Usage (Python 3.10+, pip install numpy pillow pyproj shapely scipy scikit-image tifffile imagecodecs mapbox-vector-tile) :
  python3 vegetation.py --bbox 6.775,46.605,6.815,46.640 --out ../../assets/ch/veg --work /tmp/veg
Données : swissSURFACE3D, swissALTI3D, swissIMAGE © swisstopo ; contours et bois : OpenStreetMap © contributeurs (OpenFreeMap).
Tout est gardé dans --work (reprise possible, rien dans le dépôt).
"""
import argparse, gzip, json, math, os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np

UA = {'User-Agent': 'earthlife-build/1'}
STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/{coll}/items?bbox={bbox}&limit=100'
COLLECTIONS = {'surface': 'ch.swisstopo.swisssurface3d-raster', 'relief': 'ch.swisstopo.swissalti3d'}
TILEJSON = 'https://tiles.openfreemap.org/planet'
ZOOM = 14           # tuiles de sortie = tuiles OpenFreeMap du jeu
PHOTO_ZOOM = 18     # swissIMAGE WMTS Web Mercator, environ 0,4 m par pixel de sol à 46°
WMTS = 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'
MERC = 20037508.342789244
PX = 0.5            # pas du raster (m)
MARGIN = 12.0       # marge retirée au bord de la zone (cimes coupées)

MIN_TREE = 3.0      # hauteur minimale d'un arbre (m)
PEAK_DIST = 5       # distance minimale entre deux cimes (pixels)
SMOOTH = 1.5        # lissage de la hauteur (pixels)
HEDGE_OPEN = 4      # rayon de l'ouverture morphologique (pixels) : tout ce qui est plus étroit que 4,5 m est « fin »
HEDGE_MIN_LEN = 8.0
HEDGE_STEP = 2.4
CONIFER_ASPECT, CONIFER_LUM = 2.4, 72


def get(url, tries=6, binary=True):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                data = r.read()
            return data if binary else data.decode()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(2 * (k + 1))
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(2 * (k + 1))
    sys.exit(f'introuvable : {url}')


def stac_files(kind, bbox):
    """{(est km, nord km): (année, url)} : le millésime le plus récent de chaque carré de 1 km, pas de 0,5 m."""
    url = STAC.format(coll=COLLECTIONS[kind], bbox=','.join(map(str, bbox)))
    best = {}
    while url:
        doc = json.loads(get(url, binary=False))
        for f in doc['features']:
            for k, a in f['assets'].items():
                if not k.endswith('_0.5_2056_5728.tif'):
                    continue
                name = k.split('_')
                year, sq = int(name[1]), name[2].split('-')
                key = (int(sq[0]), int(sq[1]))
                if key not in best or best[key][0] < year:
                    best[key] = (year, a['href'])
        url = next((l['href'] for l in doc.get('links', []) if l.get('rel') == 'next'), None)
    return best


def download(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 1e6:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    with open(path, 'wb') as fh:
        fh.write(data)
    return path


def read_tif(path):
    import tifffile
    a = tifffile.imread(path).astype(np.float32)
    a[a < -999] = np.nan
    return a


# ---------- photo alignée ----------

def photo_tile(cache, x, y):
    path = os.path.join(cache, str(PHOTO_ZOOM), str(x), f'{y}.jpg')
    if os.path.exists(path) and os.path.getsize(path):
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(WMTS.format(z=PHOTO_ZOOM, x=x, y=y))
    if data is None:
        return None
    with open(path, 'wb') as fh:
        fh.write(data)
    return path


def photo_square(e0, n0, cache, tr):
    """Orthophoto rééchantillonnée sur la grille du carré (2000 x 2000 pixels de 0,5 m, ligne 0 au nord)."""
    from PIL import Image
    scale = 256 * 2 ** PHOTO_ZOOM / (2 * MERC)
    cols = e0 + (np.arange(2000) + 0.5) * PX
    rows = n0 + 1000 - (np.arange(2000) + 0.5) * PX
    E, N = np.meshgrid(cols, rows)
    X, Y = tr.transform(E, N)
    gx, gy = (X + MERC) * scale, (MERC - Y) * scale
    tx, ty = (gx // 256).astype(np.int64), (gy // 256).astype(np.int64)
    pairs = [(int(u // 1000003), int(u % 1000003)) for u in np.unique(tx * 1000003 + ty)]
    with ThreadPoolExecutor(8) as pool:
        paths = dict(zip(pairs, pool.map(lambda t: photo_tile(cache, *t), pairs)))
    out = np.zeros((2000, 2000, 3), np.uint8)
    for (a, b), p in paths.items():
        if not p:
            continue
        im = np.asarray(Image.open(p).convert('RGB'))
        m = (tx == a) & (ty == b)
        out[m] = im[np.clip((gy[m] - b * 256).astype(np.int32), 0, 255), np.clip((gx[m] - a * 256).astype(np.int32), 0, 255)]
    return out


# ---------- bâtiments et bois d'OpenFreeMap ----------

def ofm_polygons(data, x, y, layer, keep):
    """Polygones (lon/lat) d'une couche de la tuile ; keep(propriétés) -> bool."""
    import mapbox_vector_tile
    from shapely.geometry import shape
    doc = mapbox_vector_tile.decode(data, y_coord_down=True).get(layer)
    if not doc:
        return []
    ext, n = doc['extent'], 2 ** ZOOM
    out = []
    for f in doc['features']:
        p = f.get('properties', {})
        if not keep(p):
            continue
        g = shape(f['geometry'])
        for poly in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
            if poly.geom_type != 'Polygon' or poly.is_empty:
                continue

            def ll(px, py):
                return (x + px / ext) / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + py / ext) / n))))
            out.append(([ll(*c) for c in poly.exterior.coords], [[ll(*c) for c in r.coords] for r in poly.interiors]))
    return out


def ofm_tile(template, x, y, cache):
    path = os.path.join(cache, f'{x}-{y}.pbf')
    if os.path.exists(path) and os.path.getsize(path):
        return open(path, 'rb').read()
    data = get(template.format(z=ZOOM, x=x, y=y))
    if data[:2] == b'\x1f\x8b':
        data = gzip.decompress(data)
    os.makedirs(cache, exist_ok=True)
    with open(path, 'wb') as fh:
        fh.write(data)
    return data


def draw_masks(tiles, template, cache, origin, shape, to_lv):
    """Masques (bâtiments élargis de 1 m, bois) sur la grille de la mosaïque."""
    from PIL import Image, ImageDraw
    from shapely.geometry import Polygon
    e0, n1 = origin
    h, w = shape
    bati, bois = Image.new('L', (w, h), 0), Image.new('L', (w, h), 0)
    db, dw = ImageDraw.Draw(bati), ImageDraw.Draw(bois)

    def px(coords):
        xs, ys = to_lv.transform([c[0] for c in coords], [c[1] for c in coords])
        return [((a - e0) / PX, (n1 - b) / PX) for a, b in zip(xs, ys)]
    for x, y in tiles:
        data = ofm_tile(template, x, y, cache)
        for ring, holes in ofm_polygons(data, x, y, 'building', lambda p: not p.get('hide_3d') and not (p.get('render_min_height') or 0) > 0):
            xs, ys = to_lv.transform([c[0] for c in ring], [c[1] for c in ring])
            g = Polygon(list(zip(xs, ys))).buffer(1.0)
            for part in ([g] if g.geom_type == 'Polygon' else list(g.geoms)):
                db.polygon([((a - e0) / PX, (n1 - b) / PX) for a, b in part.exterior.coords], fill=255)
        for ring, holes in ofm_polygons(data, x, y, 'landcover', lambda p: p.get('class') == 'wood'):
            dw.polygon(px(ring), fill=255)
            for hole in holes:
                dw.polygon(px(hole), fill=0)
    return np.asarray(bati) > 0, np.asarray(bois) > 0


# ---------- détection ----------

def detect_trees(chm, green, bati, rgb, origin):
    from scipy import ndimage as ndi
    from skimage.feature import peak_local_max
    from skimage.segmentation import watershed
    e0, n1 = origin
    veg = (chm >= 1.0) & green & ~bati
    c = np.where(veg, chm, 0).astype(np.float32)
    cs = ndi.gaussian_filter(c, SMOOTH)
    pk = peak_local_max(cs, min_distance=PEAK_DIST, threshold_abs=MIN_TREE, labels=(cs >= MIN_TREE * 0.8).astype(np.uint8), exclude_border=False)
    markers = np.zeros(chm.shape, np.int32)
    markers[pk[:, 0], pk[:, 1]] = np.arange(1, len(pk) + 1)
    lab = watershed(-cs, markers, mask=(c >= 1.5))
    ids = np.arange(1, len(pk) + 1)
    area = ndi.sum(np.ones_like(c), lab, ids) * PX * PX
    hmax = ndi.maximum(c, lab, ids)
    f = rgb.astype(np.float32)
    out = []
    for i, (r, k) in enumerate(pk):
        win = f[max(0, r - 3):r + 4, max(0, k - 3):k + 4].reshape(-1, 3).mean(0)
        lum = 0.3 * win[0] + 0.59 * win[1] + 0.11 * win[2]
        h, rad = float(hmax[i]), math.sqrt(float(area[i]) / math.pi)
        conifer = int(h >= 7 and h / max(2 * rad, 0.5) >= CONIFER_ASPECT and lum <= CONIFER_LUM)
        out.append((e0 + (k + 0.5) * PX, n1 - (r + 0.5) * PX, h, rad, conifer))
    return out


def detect_hedges(chm, green, bati, origin):
    from scipy import ndimage as ndi
    from scipy.spatial import cKDTree
    from skimage.morphology import disk, skeletonize
    veg = (chm >= 0.8) & green & ~bati
    st = disk(HEDGE_OPEN)
    blob = ndi.binary_opening(veg, structure=st)
    thin = veg & ~ndi.binary_dilation(blob, structure=disk(2))
    lab, n = ndi.label(thin, structure=np.ones((3, 3)))
    sizes = ndi.sum(thin, lab, range(1, n + 1))
    thin &= np.isin(lab, 1 + np.nonzero(sizes >= 30)[0])
    dist = ndi.distance_transform_edt(thin).astype(np.float32) * PX
    skel = skeletonize(thin)
    sl = ndi.label(skel, structure=np.ones((3, 3)))[0]
    out = []
    for i, box in enumerate(ndi.find_objects(sl)):
        if box is None:
            continue
        rr, cc = np.nonzero(sl[box] == i + 1)
        rr, cc = rr + box[0].start, cc + box[1].start
        if len(rr) * PX * 1.15 < HEDGE_MIN_LEN:
            continue
        width = 2 * float(np.median(dist[rr, cc]))
        h = float(np.median(chm[rr, cc]))
        if width > 4.0 or not 1.0 <= h <= 5.0:
            continue
        pts = np.stack([cc, rr], 1).astype(np.float64) * PX
        tree = cKDTree(pts)
        kept, grid = [], {}
        for j in np.lexsort((pts[:, 1], pts[:, 0])):
            p = pts[j]
            g = (int(p[0] // HEDGE_STEP), int(p[1] // HEDGE_STEP))
            if any((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < HEDGE_STEP ** 2 for a in (-1, 0, 1) for b in (-1, 0, 1) for q in grid.get((g[0] + a, g[1] + b), ())):
                continue
            kept.append(j)
            grid.setdefault(g, []).append(p)
        for j in kept:
            idx = tree.query_ball_point(pts[j], 2.5)
            dx, dz = 1.0, 0.0
            if len(idx) >= 3:
                q = pts[idx] - pts[idx].mean(0)
                dx, dz = np.linalg.svd(q, full_matrices=False)[2][0]
            out.append((origin[0] + pts[j][0] + PX / 2, origin[1] - pts[j][1] - PX / 2, math.degrees(math.atan2(-dz, dx)), float(chm[int(pts[j][1] / PX), int(pts[j][0] / PX)]), i))
    return out


# ---------- principal ----------

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--bbox', required=True, help='ouest,sud,est,nord en degrés (zone à relever, arrondie aux carrés de 1 km)')
    ap.add_argument('--out', required=True, help='dossier de sortie (assets/ch/veg)')
    ap.add_argument('--work', required=True, help='dossier de travail')
    a = ap.parse_args()
    from pyproj import Transformer
    w, s, e, n = map(float, a.bbox.split(','))
    to_lv = Transformer.from_crs(4326, 2056, always_xy=True)
    from_lv = Transformer.from_crs(2056, 4326, always_xy=True)
    to_merc = Transformer.from_crs(2056, 3857, always_xy=True)
    xs, ys = to_lv.transform([w, e, w, e], [s, s, n, n])
    e_lo, e_hi = int(min(xs) // 1000), int(max(xs) // 1000)
    n_lo, n_hi = int(min(ys) // 1000), int(max(ys) // 1000)
    squares = [(ee, nn) for ee in range(e_lo, e_hi + 1) for nn in range(n_lo, n_hi + 1)]
    print(f'{len(squares)} carrés de 1 km : est {e_lo}-{e_hi}, nord {n_lo}-{n_hi}', file=sys.stderr)
    bb = f'{w},{s},{e},{n}'
    files = {k: stac_files(k, [w - 0.001, s - 0.001, e + 0.001, n + 0.001]) for k in COLLECTIONS}
    W, H = (e_hi - e_lo + 1) * 2000, (n_hi - n_lo + 1) * 2000
    origin = (e_lo * 1000, (n_hi + 1) * 1000)
    chm = np.full((H, W), np.nan, np.float32)
    rgb = np.zeros((H, W, 3), np.uint8)
    for sq in squares:
        if sq not in files['surface'] or sq not in files['relief']:
            sys.exit(f'carré {sq} absent de swissSURFACE3D ou de swissALTI3D')
        paths = [download(files[k][sq][1], os.path.join(a.work, 'dl', os.path.basename(files[k][sq][1]))) for k in ('surface', 'relief')]
        r, c = (n_hi - sq[1]) * 2000, (sq[0] - e_lo) * 2000
        chm[r:r + 2000, c:c + 2000] = read_tif(paths[0]) - read_tif(paths[1])
        rgb[r:r + 2000, c:c + 2000] = photo_square(sq[0] * 1000, sq[1] * 1000, os.path.join(a.work, 'swissimage'), to_merc)
        print(f'  {sq} : surface {files["surface"][sq][0]}, relief {files["relief"][sq][0]}', file=sys.stderr)
    chm = np.nan_to_num(chm, nan=-9)
    f = rgb.astype(np.int16)
    green = (f[..., 1] > f[..., 0] + 2) & (f[..., 1] > f[..., 2] + 4)
    del f

    tj = json.loads(get(TILEJSON, binary=False))
    template = tj['tiles'][0]
    lons, lats = from_lv.transform([origin[0], origin[0] + W * PX, origin[0], origin[0] + W * PX], [origin[1], origin[1], origin[1] - H * PX, origin[1] - H * PX])

    def tile_of(lon, lat):
        k = 2 ** ZOOM
        return int((lon + 180) / 360 * k), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * k)
    t0, t1 = tile_of(min(lons), max(lats)), tile_of(max(lons), min(lats))
    otiles = [(x, y) for x in range(t0[0], t1[0] + 1) for y in range(t0[1], t1[1] + 1)]
    bati, bois = draw_masks(otiles, template, os.path.join(a.work, 'ofm'), origin, (H, W), to_lv)
    print(f'  bâti {bati.mean() * 100:.1f} % et bois {bois.mean() * 100:.1f} % de la zone', file=sys.stderr)

    trees = detect_trees(chm, green, bati, rgb, origin)
    hedges = detect_hedges(chm, green, bati, origin)
    print(f'  {len(trees)} cimes, {len(hedges)} pièces de haie avant filtre', file=sys.stderr)

    inner = (origin[0] + MARGIN, origin[1] - H * PX + MARGIN, origin[0] + W * PX - MARGIN, origin[1] - MARGIN)

    def keep(x, y):
        if not (inner[0] <= x <= inner[2] and inner[1] <= y <= inner[3]):
            return False
        return not bois[int((origin[1] - y) / PX), int((x - origin[0]) / PX)]
    trees = [t for t in trees if keep(t[0], t[1])]
    hedges = [t for t in hedges if keep(t[0], t[1])]
    conifers = sum(t[4] for t in trees)
    print(f'  hors bois : {len(trees)} arbres (dont {conifers} conifères), {len(hedges)} pièces de haie '
          f'({len(set(h[4] for h in hedges))} haies, ~{len(hedges) * HEDGE_STEP:.0f} m)', file=sys.stderr)

    # tuiles de sortie
    per = {}

    def bucket(x, y):
        lon, lat = from_lv.transform(x, y)
        return lon, lat, '%d/%d' % tile_of(lon, lat)
    for (x, y, h, r, k) in trees:
        lon, lat, key = bucket(x, y)
        per.setdefault(key, {'t': [], 'h': []})['t'].append([round(lon * 1e6), round(lat * 1e6), round(h * 10), round(r * 10), k])
    for (x, y, yaw, h, _i) in hedges:
        lon, lat, key = bucket(x, y)
        per.setdefault(key, {'t': [], 'h': []})['h'].append([round(lon * 1e6), round(lat * 1e6), round(yaw), round(h * 10)])
    cx, cy = from_lv.transform([inner[0], inner[2], inner[0], inner[2]], [inner[1], inner[1], inner[3], inner[3]])
    cover = [round(max(cx[0], cx[2]), 5), round(max(cy[0], cy[1]), 5), round(min(cx[1], cx[3]), 5), round(min(cy[2], cy[3]), 5)]
    covered = sorted({f'{x}/{y}' for x in range(t0[0], t1[0] + 1) for y in range(t0[1], t1[1] + 1)})
    for key in covered:
        doc = per.get(key, {'t': [], 'h': []})
        doc['t'].sort(key=lambda r: (r[1], r[0]))
        doc['h'].sort(key=lambda r: (r[1], r[0]))
        doc['src'] = 'swissSURFACE3D, swissALTI3D et swissIMAGE, swisstopo ; contours et bois OpenStreetMap'
        x, y = key.split('/')
        os.makedirs(os.path.join(a.out, str(ZOOM), x), exist_ok=True)
        with open(os.path.join(a.out, str(ZOOM), x, f'{y}.json'), 'w') as fh:
            json.dump(doc, fh, separators=(',', ':'))
    with open(os.path.join(a.out, 'index.json'), 'w') as fh:
        json.dump({'zoom': ZOOM, 'cover': cover, 'tiles': covered, 'src': 'swisstopo'}, fh, separators=(',', ':'))
    size = sum(os.path.getsize(os.path.join(a.out, str(ZOOM), *k.split('/')[:1], k.split('/')[1] + '.json')) for k in covered)
    print(f'écrit : {len(covered)} tuiles, {size / 1024:.0f} Ko, zone couverte {cover}', file=sys.stderr)


if __name__ == '__main__':
    main()
