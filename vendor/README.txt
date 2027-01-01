Babylon.js 8.0.0 (babylon.js) and Babylon.js loaders 8.0.0 (babylonjs.loaders.min.js) are bundled here so the
game never depends on a public CDN. The loader still falls back to pinned jsDelivr / unpkg URLs if these files
are missing. Licence: Apache 2.0 (BABYLON_LICENSE_APACHE_2.0.md). To refresh: tools/install-vendor.sh.
firebase.js             Firebase JS SDK 13.5.1, app-compat + auth-compat builds joined in that order (Apache-2.0, same text as BABYLON_LICENSE_APACHE_2.0.md). Accounts. Loaded only when src/hof-cloud-config.js has a Firebase project.
supabase.js             supabase-js 2.120.1 UMD build (MIT, see SUPABASE_LICENSE_MIT.txt). Loaded when the online matches are opened.
ktx2/                   KTX2 picture decoder: babylonjs-ktx2decoder 8.0.0 and the Basis Universal transcoder from @babylonjs/ktx2decoder 8.0.0 (Apache-2.0, same text as BABYLON_LICENSE_APACHE_2.0.md; Basis Universal (c) Binomial LLC). Loaded by src/hof-ktx-1.0.js.
                        zstddec.wasm is the decoder inside zstddec 0.1.0 (MIT, (c) Don McCurdy; Zstandard BSD, (c) Meta: see ZSTDDEC_LICENSE.txt); the uastc_*.wasm come with @babylonjs/ktx2decoder.
