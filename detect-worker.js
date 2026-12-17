// Détection des personnes en arrière-plan (fil séparé : le jeu reste fluide).
// Le jeu envoie l'image de la caméra au moment du tir (+ la position du viseur) ;
// le fil répond : y avait-il le corps d'une personne sous le viseur ?
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';
// le moteur MediaPipe est un script classique : on l'exécute dans la portée globale du fil
self.import = async url => { const src = await (await fetch(url)).text(); (0, eval)(src); };

let det = null, ready = false;
(async () => {
  const { FilesetResolver, ObjectDetector } = await import(BASE + '/vision_bundle.mjs');
  const fs = await FilesetResolver.forVisionTasks(BASE + '/wasm');
  det = await ObjectDetector.createFromOptions(fs, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'IMAGE',
    scoreThreshold: 0.35, maxResults: 4, categoryAllowlist: ['person'] });
  // premier passage à vide pour « chauffer » le modèle (le 1er calcul est toujours lent)
  try { const c = new OffscreenCanvas(64, 64); det.detect(c.transferToImageBitmap()); } catch (_) {}
  ready = true; postMessage({ ready: true });
})().catch(e => postMessage({ error: String(e && e.message || e) }));

// zone du corps : le centre du cadre (les côtés du cadre sont souvent vides : bras écartés, fond)
function onBodyOf(b, cx, cy) {
  const [x, y, w, h] = b;
  return cx >= x + w * 0.22 && cx <= x + w * 0.78 && cy >= y + h * 0.04 && cy <= y + h * 0.97;
}

onmessage = e => {
  const { bmp, cx, cy, id } = e.data;
  let boxes = [], onBody = false;
  try {
    if (ready) {
      const W = bmp.width, H = bmp.height;
      const r = det.detect(bmp);
      // on ignore les silhouettes trop petites (poupées, photos, tableaux lointains)
      boxes = r.detections.filter(d => d.boundingBox.width * d.boundingBox.height > W * H * 0.02 && d.boundingBox.height > H * 0.18)
        .map(d => { const b = d.boundingBox; return [b.originX / W, b.originY / H, b.width / W, b.height / H]; });
      onBody = boxes.some(b => onBodyOf(b, cx, cy));
    }
  } catch (err) { postMessage({ error: String(err && err.message || err) }); }
  try { bmp.close(); } catch (_) {}
  postMessage({ id, ready, boxes, onBody });
};
