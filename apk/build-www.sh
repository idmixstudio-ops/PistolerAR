#!/usr/bin/env bash
# Rassemble le jeu dans apk/www et y intègre les bibliothèques et le modèle de détection
# (l'application n'a plus besoin de les télécharger).
set -euo pipefail
cd "$(dirname "$0")/.."
W=apk/www
rm -rf "$W" && mkdir -p "$W/vendor/mediapipe/wasm" "$W/vendor/models"
cp -r index.html detect-worker.js manifest.webmanifest ui audio models "$W/"
get(){ curl -fsSL --retry 4 -o "$2" "$1"; }
get https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js "$W/vendor/three.min.js"
get https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js "$W/vendor/GLTFLoader.js"
get https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js "$W/vendor/peerjs.min.js"
MP=https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0
get "$MP/vision_bundle.mjs" "$W/vendor/mediapipe/vision_bundle.mjs"
for f in vision_wasm_internal.js vision_wasm_internal.wasm vision_wasm_module_internal.js vision_wasm_module_internal.wasm; do
  get "$MP/wasm/$f" "$W/vendor/mediapipe/wasm/$f"
done
get https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite "$W/vendor/models/efficientdet_lite0.tflite"
# adresses Internet -> fichiers locaux
sed -i 's#https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js#vendor/three.min.js#; s#https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js#vendor/GLTFLoader.js#; s#https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js#vendor/peerjs.min.js#' "$W/index.html"
sed -i 's#https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0#./vendor/mediapipe#; s#https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite#./vendor/models/efficientdet_lite0.tflite#' "$W/detect-worker.js"
# dans l'application : pas de service worker ni de bouton « installer »
sed -i "s#if('serviceWorker' in navigator)#if(false)#" "$W/index.html"
if grep -o "src=\"https://[^\"]*\|import(.https://[^)]*" "$W/index.html" "$W/detect-worker.js" | grep -q .; then echo "Adresses externes restantes :"; grep -o "https://[^'\" )]*" "$W/index.html" "$W/detect-worker.js" | sort -u; fi
du -sh "$W"
