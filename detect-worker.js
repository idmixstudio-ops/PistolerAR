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

// ===== signature de tenue : couleurs du haut et du bas de la personne =====
// histogramme de teintes (12 teintes « douces ») + 3 niveaux de gris (noir / gris / blanc)
function hist(d) {
  const B = new Float32Array(15); let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 8) {
    const R = d[i], G = d[i + 1], Bl = d[i + 2], mx = Math.max(R, G, Bl), mn = Math.min(R, G, Bl);
    const v = mx / 255, sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.25 || v < 0.16) B[12 + (v < 0.32 ? 0 : v < 0.68 ? 1 : 2)] += 1;
    else {
      let h = mx === R ? ((G - Bl) / (mx - mn)) % 6 : mx === G ? (Bl - R) / (mx - mn) + 2 : (R - G) / (mx - mn) + 4;
      h = (h * 60 + 360) % 360; const f = h / 30, i0 = Math.floor(f), fr = f - i0;
      B[i0 % 12] += 1 - fr; B[(i0 + 1) % 12] += fr;
    }
    r += R; g += G; b += Bl; n++;
  }
  let t = 0; for (const x of B) t += x; if (t) for (let k = 0; k < 15; k++) B[k] /= t;
  return { h: Array.from(B), c: n ? [r / n, g / n, b / n].map(Math.round) : [0, 0, 0] };
}
function sigOf(bmp, b) {
  const W = bmp.width, H = bmp.height, oc = new OffscreenCanvas(W, H), g = oc.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  const reg = (x0, y0, x1, y1) => {
    const X = Math.max(0, Math.round((b[0] + b[2] * x0) * W)), Y = Math.max(0, Math.round((b[1] + b[3] * y0) * H));
    const w = Math.max(2, Math.min(W - X, Math.round(b[2] * (x1 - x0) * W))), h = Math.max(2, Math.min(H - Y, Math.round(b[3] * (y1 - y0) * H)));
    return hist(g.getImageData(X, Y, w, h).data);
  };
  return { top: reg(0.3, 0.2, 0.7, 0.5), bot: reg(0.32, 0.56, 0.68, 0.88) };
}

onmessage = e => {
  const { bmp, cx, cy, id, wantSig, t0 } = e.data;
  let boxes = [], onBody = false, sig = null, found = false, hits = [];
  try {
    if (ready) {
      const W = bmp.width, H = bmp.height;
      const r = det.detect(bmp);
      // on ignore les silhouettes trop petites (poupées, photos, tableaux lointains)
      boxes = r.detections.filter(d => d.boundingBox.width * d.boundingBox.height > W * H * 0.02 && d.boundingBox.height > H * 0.18)
        .map(d => { const b = d.boundingBox; return [b.originX / W, b.originY / H, b.width / W, b.height / H]; });
      if (id === 'sig') {                      // photo de tenue : la plus grande personne de l'image
        const big = boxes.slice().sort((a, b) => b[2] * b[3] - a[2] * a[3])[0];
        if (big) { found = true; sig = sigOf(bmp, big); }
      } else if (id === 'nade') {              // grenade : les personnes près du point d'explosion (pieds)
        hits = boxes.map(b => { const bcx = b[0] + b[2] / 2, foot = b[1] + b[3], dx = Math.abs(cx - bcx) / b[2];
          if (cy < b[1] + b[3] * 0.3 || cy > foot + b[3] * 0.35 || dx > 1.3) return null;
          return { dmg: dx < 0.5 ? 60 : Math.round(60 - (dx - 0.5) / 0.8 * 40), sig: wantSig ? sigOf(bmp, b) : null }; }).filter(Boolean);
      } else {                                 // tir : la personne sous le viseur
        const hit = boxes.filter(b => onBodyOf(b, cx, cy)).sort((a, b) => b[2] * b[3] - a[2] * a[3])[0];
        onBody = !!hit;
        if (hit && wantSig) sig = sigOf(bmp, hit);
      }
    }
  } catch (err) { postMessage({ error: String(err && err.message || err) }); }
  try { bmp.close(); } catch (_) {}
  postMessage({ id, ready, boxes, onBody, sig, found, hits, t0, mp: !!wantSig });
};
