// Worker des tuiles : téléchargement (ou lecture du cache), décodage et conversion hors du fil principal,
// pour que le jeu reste fluide quand une nouvelle zone arrive pendant la marche.
import { fetchTileBytes, featuresFromBytes, tileToLonLat } from './tiles.js';
import { loadSuisseTuile } from './suisse.js';
import { loadVegTuile, vegFeatures } from './vegetation.js';
import { loadDemTile } from './dem.js';

self.onmessage = async (e) => {
  const { id, kind, url, x, y, z, origin, suisse = true, veg: vegOn = true } = e.data;
  try {
    // Tuile d'altitude (relief) : téléchargement, décodage du PNG, altitudes rendues sans copie.
    if (kind === 'relief') {
      const res = await loadDemTile(url);
      self.postMessage({ id, ...res }, [res.elev.buffer]);
      return;
    }
    // Bâtiments suisses réels (suisse.js) : vide hors de Suisse, sans requête ; jamais d'échec pour le jeu.
    const c = tileToLonLat(x + 0.5, y + 0.5, z);
    // Arbres et haies réels (vegetation.js) : même règle.
    const [{ bytes, cached }, swiss, veg] = await Promise.all([fetchTileBytes(url), suisse ? loadSuisseTuile(x, y, z, c.lat, c.lon) : null, vegOn ? loadVegTuile(x, y, z, c.lat, c.lon) : null]);
    const t0 = performance.now();
    const features = { ...featuresFromBytes(bytes, x, y, z, origin, swiss), ...vegFeatures(veg, x, y, z, origin) };
    self.postMessage({ id, features, cached, size: bytes.length, ms: performance.now() - t0 });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message ?? err), status: err?.status });
  }
};
