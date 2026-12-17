// Détection des personnes en arrière-plan (fil séparé : le jeu reste fluide).
// Reçoit une petite image de la caméra + la position du viseur, renvoie : personne sous le viseur ?
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite2/int8/1/efficientdet_lite2.tflite';
const SEGM = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/1/deeplab_v3.tflite';
// le moteur MediaPipe est un script classique : on l'exécute dans la portée globale du fil
self.import = async url => { const src = await (await fetch(url)).text(); (0, eval)(src); };

let det = null, seg = null, personIdx = 15, ready = false;
(async () => {
  const { FilesetResolver, ObjectDetector, ImageSegmenter } = await import(BASE + '/vision_bundle.mjs');
  const fs = await FilesetResolver.forVisionTasks(BASE + '/wasm');
  det = await ObjectDetector.createFromOptions(fs, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'IMAGE',
    scoreThreshold: 0.4, maxResults: 4, categoryAllowlist: ['person'] });
  try {
    seg = await ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: SEGM, delegate: 'CPU' }, runningMode: 'IMAGE',
      outputCategoryMask: true, outputConfidenceMasks: false });
    const i = (seg.getLabels ? seg.getLabels() : []).indexOf('person'); if (i >= 0) personIdx = i;
  } catch (e) { seg = null; }
  ready = true; postMessage({ ready: true });
})().catch(e => postMessage({ error: String(e && e.message || e) }));

onmessage = e => {
  const { bmp, cx, cy } = e.data;
  let boxes = [], onBody = false;
  try {
    if (ready) {
      const W = bmp.width, H = bmp.height;
      const r = det.detect(bmp);
      // on ignore les silhouettes trop petites (poupées, photos, tableaux lointains)
      boxes = r.detections.filter(d => d.boundingBox.width * d.boundingBox.height > W * H * 0.02 && d.boundingBox.height > H * 0.18)
        .map(d => { const b = d.boundingBox; return [b.originX / W, b.originY / H, b.width / W, b.height / H]; });
      const inBox = boxes.some(b => cx >= b[0] && cx <= b[0] + b[2] && cy >= b[1] && cy <= b[1] + b[3]);
      if (inBox) {
        if (seg) {
          const sr = seg.segment(bmp), m = sr.categoryMask;
          if (m) {
            const a = m.getAsUint8Array(), mw = m.width, mh = m.height, x0 = cx * mw, y0 = cy * mh; let n = 0;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
              const x = Math.round(x0 + dx), y = Math.round(y0 + dy);
              if (x >= 0 && y >= 0 && x < mw && y < mh && a[y * mw + x] === personIdx) n++;
            }
            onBody = n >= 6;
          }
          try { sr.close && sr.close(); } catch (_) {}
        } else onBody = true;
      }
    }
  } catch (err) { postMessage({ error: String(err && err.message || err) }); }
  try { bmp.close(); } catch (_) {}
  postMessage({ boxes, onBody });
};
