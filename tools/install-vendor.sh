#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p vendor
curl -fL https://cdn.jsdelivr.net/npm/babylonjs@8.0.0/babylon.js -o vendor/babylon.js.tmp
curl -fL https://cdn.jsdelivr.net/npm/babylonjs-loaders@8.0.0/babylonjs.loaders.min.js -o vendor/babylonjs.loaders.min.js.tmp
mv vendor/babylon.js.tmp vendor/babylon.js
mv vendor/babylonjs.loaders.min.js.tmp vendor/babylonjs.loaders.min.js
