"""Couleur réelle des toits à partir de swissIMAGE (orthophoto swisstopo, © swisstopo).

Pour chaque bâtiment, on lit les pixels de l'orthophoto (tuiles WMTS Web Mercator, zoom 19, environ 0,3 m par pixel)
qui tombent dans son emprise rétrécie de 0,6 m, on écarte l'ombre (le quart le plus sombre) et la végétation qui
déborde, et on garde la couleur médiane : un entier 0xRRGGBB (0 = inconnue). Utilisé par build.py (--couleurs).

Dépendances : numpy, Pillow, pyproj, shapely (déjà demandées par build.py, plus numpy et Pillow).
Les tuiles téléchargées sont gardées dans le dossier de travail (reprise possible, rien dans le dépôt).
"""
import io, math, os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

ZOOM = 19
WMTS = 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'
ORIGIN = 20037508.342789244
SCALE = 256 * 2 ** ZOOM / (2 * ORIGIN)  # pixels globaux par mètre Web Mercator
MIN_PIXELS = 12      # sous ce nombre de pixels dans l'emprise : couleur inconnue
SHADOW_CUT = 25      # centile de luminance en dessous duquel on écarte l'ombre
MIN_KEPT = 0.3       # part des pixels qui doit rester (hors végétation) pour garder la couleur


def global_px(X, Y):
    return (X + ORIGIN) * SCALE, (ORIGIN - Y) * SCALE


def tile_path(cache, x, y):
    return os.path.join(cache, str(ZOOM), str(x), f'{y}.jpg')


def fetch_tile(cache, x, y, tries=5):
    path = tile_path(cache, x, y)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    url = WMTS.format(z=ZOOM, x=x, y=y)
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'earthlife-build/1'}), timeout=40) as r:
                data = r.read()
            with open(path, 'wb') as fh:
                fh.write(data)
            return path
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            code = getattr(e, 'code', None)
            if code == 404:
                return None
            time.sleep(1.5 * (k + 1))
    print(f'  tuile {x}/{y} introuvable après {tries} essais', file=sys.stderr)
    return None


def tiles_of(bounds):
    x0, y0, x1, y1 = bounds
    return [(tx, ty) for tx in range(int(x0 // 256), int(x1 // 256) + 1) for ty in range(int(y0 // 256), int(y1 // 256) + 1)]


def roof_colours(shapes, cache, workers=8):
    """shapes : emprises (shapely, Lambert 95 / EPSG:2056). Retourne une liste d'entiers 0xRRGGBB (0 = inconnue)."""
    import numpy as np
    from PIL import Image, ImageDraw
    from pyproj import Transformer
    from shapely.ops import transform as shp_transform

    to_merc = Transformer.from_crs(2056, 3857, always_xy=True)
    polys = []
    for s in shapes:
        inner = s.buffer(-0.6)
        if inner.is_empty or inner.area < 6:
            inner = s.buffer(-0.2)
        if inner.is_empty:
            inner = s
        geoms = [inner] if inner.geom_type == 'Polygon' else list(getattr(inner, 'geoms', []))
        polys.append([shp_transform(lambda x, y, z=None: global_px(*to_merc.transform(x, y)), g) for g in geoms if g.geom_type == 'Polygon'])

    needed = set()
    for ps in polys:
        for p in ps:
            needed.update(tiles_of(p.bounds))
    print(f'  swissIMAGE : {len(needed)} tuiles à lire (zoom {ZOOM})', file=sys.stderr)
    todo = [t for t in needed if not os.path.exists(tile_path(cache, *t))]
    if todo:
        with ThreadPoolExecutor(workers) as pool:
            for i, _ in enumerate(pool.map(lambda t: fetch_tile(cache, *t), todo)):
                if (i + 1) % 250 == 0:
                    print(f'    {i + 1}/{len(todo)}', file=sys.stderr)

    decoded = {}

    def tile_array(tx, ty):
        key = (tx, ty)
        if key not in decoded:
            if len(decoded) > 400:
                decoded.clear()
            path = tile_path(cache, tx, ty)
            if os.path.exists(path) and os.path.getsize(path) > 0:
                decoded[key] = np.asarray(Image.open(path).convert('RGB'))
            else:
                decoded[key] = None
        return decoded[key]

    out = []
    for ps in polys:
        pix = []
        for p in ps:
            x0, y0, x1, y1 = p.bounds
            tx0, ty0 = int(x0 // 256), int(y0 // 256)
            tx1, ty1 = int(x1 // 256), int(y1 // 256)
            canvas = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256, 3), dtype=np.uint8)
            ok = True
            for tx in range(tx0, tx1 + 1):
                for ty in range(ty0, ty1 + 1):
                    a = tile_array(tx, ty)
                    if a is None:
                        ok = False
                        continue
                    canvas[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a
            if not ok:
                continue
            mask = Image.new('L', (canvas.shape[1], canvas.shape[0]), 0)
            draw = ImageDraw.Draw(mask)
            draw.polygon([(a - tx0 * 256, b - ty0 * 256) for a, b in p.exterior.coords], fill=255)
            for hole in p.interiors:
                draw.polygon([(a - tx0 * 256, b - ty0 * 256) for a, b in hole.coords], fill=0)
            m = np.asarray(mask) > 0
            if m.any():
                pix.append(canvas[m])
        out.append(median_colour(np.concatenate(pix)) if pix else 0)
    return out


def median_colour(px):
    """px : tableau (N, 3) uint8. Couleur médiane des pixels clairs et non verts, ou 0."""
    import numpy as np
    if len(px) < MIN_PIXELS:
        return 0
    f = px.astype(np.float32)
    lum = f[:, 0] * 0.299 + f[:, 1] * 0.587 + f[:, 2] * 0.114
    f = f[lum >= np.percentile(lum, SHADOW_CUT)]
    green = (f[:, 1] > f[:, 0] + 8) & (f[:, 1] > f[:, 2] + 8)
    if (~green).sum() < MIN_KEPT * len(px) * (1 - SHADOW_CUT / 100):
        return 0
    f = f[~green]
    r, g, b = (int(round(float(np.median(f[:, i])))) for i in range(3))
    return (r << 16) | (g << 8) | b or 1
