// Pictures that stay compressed on the graphics chip (KTX2, a quarter of the memory). The game still asks for the usual
// picture; when a compressed copy exists and the device can use it, the copy is loaded, and the usual one if that fails.
// FILES is written by tools/ktx2/build.mjs from list.json. #imageN: the Nth picture inside a model.
(() => {
  const FILES = {
"assets/models/endgame/ambulance.glb#image0":"9809df2363",
"assets/models/endgame/ambulance.glb#image1":"81dfe9a9bd",
"assets/models/endgame/ambulance.glb#image2":"04482c1b9c",
"assets/models/endgame/fern_02.glb#image0":"6ac1e35de6",
"assets/models/endgame/fern_02.glb#image1":"32245b5d31",
"assets/models/endgame/fern_02.glb#image2":"a47f15489d",
"assets/models/endgame/large_iron_gate.glb#image0":"813b1e6e34",
"assets/models/endgame/large_iron_gate.glb#image1":"efd3257bf9",
"assets/models/endgame/large_iron_gate.glb#image2":"fb9b6b4b15",
"assets/models/endgame/metal_office_desk.glb#image0":"345b2c6a8d",
"assets/models/endgame/metal_office_desk.glb#image1":"f21d732e6e",
"assets/models/endgame/metal_office_desk.glb#image2":"fb909b8f10",
"assets/models/endgame/old_military_crate.glb#image0":"612de39122",
"assets/models/endgame/old_military_crate.glb#image1":"74ba1a0c8e",
"assets/models/endgame/old_military_crate.glb#image2":"2203643acb",
"assets/models/endgame/painted_wooden_cabinet.glb#image0":"9553a3b5a8",
"assets/models/endgame/painted_wooden_cabinet.glb#image1":"72d127d21f",
"assets/models/endgame/painted_wooden_cabinet.glb#image2":"8b2a66ae74",
"assets/models/endgame/painted_wooden_cabinet_02.glb#image0":"2c09662474",
"assets/models/endgame/painted_wooden_cabinet_02.glb#image1":"7baa2aef2b",
"assets/models/endgame/painted_wooden_cabinet_02.glb#image2":"47999f1da4",
"assets/models/endgame/painted_wooden_shelves.glb#image0":"65440f878e",
"assets/models/endgame/painted_wooden_shelves.glb#image1":"fd2cafc276",
"assets/models/endgame/painted_wooden_shelves.glb#image2":"f2740f56c2",
"assets/models/endgame/rocks.glb#image0":"c8c8212f08",
"assets/models/endgame/rocks.glb#image1":"9a223af9c0",
"assets/models/endgame/rocks.glb#image2":"1292f72981",
"assets/models/endgame/sofa_02.glb#image0":"7c22e8958f",
"assets/models/endgame/sofa_02.glb#image1":"f2ffba34fe",
"assets/models/endgame/sofa_02.glb#image2":"87a7ab16b2",
"assets/models/endgame/stone_fire_pit.glb#image0":"af7448ca6b",
"assets/models/endgame/stone_fire_pit.glb#image1":"a8f2f27f12",
"assets/models/endgame/stone_fire_pit.glb#image2":"799d8e7f8f",
"assets/models/endgame/tree_stump_01.glb#image0":"7da3c303e1",
"assets/models/endgame/tree_stump_01.glb#image1":"d9b89fc110",
"assets/models/endgame/tree_stump_01.glb#image2":"40791153e3",
"assets/models/endgame/wooden_crate_02.glb#image0":"1da4b48a1d",
"assets/models/endgame/wooden_crate_02.glb#image1":"be1da9833e",
"assets/models/endgame/wooden_crate_02.glb#image2":"6f266f4789",
"assets/models/endgame/wooden_picnic_table.glb#image0":"3bbac01524",
"assets/models/endgame/wooden_picnic_table.glb#image1":"c9e0640b00",
"assets/models/endgame/wooden_picnic_table.glb#image2":"a69406896a",
"assets/models/endgame/wooden_picnic_table.glb#image3":"f7ff1a2068",
"assets/models/endgame/wooden_picnic_table.glb#image4":"80ad38e461",
"assets/models/endgame/wooden_picnic_table.glb#image5":"8990f4b218",
"assets/models/hands/glove_albedo_v323.jpg":"fe3e38a83a",
"assets/models/hands/glove_normal_v323.jpg":"fed4e1c2dd",
"assets/models/hands/glove_orm_v323.jpg":"df62c782bd",
"assets/models/hands/sleeve_folds_v341.webp":"6694abced6",
"assets/models/harbor3/barrel_blue.glb#image0":"37d4a94ae7",
"assets/models/harbor3/barrel_blue.glb#image1":"af80408d7c",
"assets/models/harbor3/barrel_blue.glb#image2":"eb4545d41e",
"assets/models/harbor3/barrel_rust.glb#image0":"fef20d01da",
"assets/models/harbor3/barrel_rust.glb#image1":"355da160d9",
"assets/models/harbor3/barrel_rust.glb#image2":"5ac92d8945",
"assets/models/harbor3/covered_car.glb#image0":"67e6e95b24",
"assets/models/harbor3/covered_car.glb#image1":"79db42759a",
"assets/models/harbor3/covered_car.glb#image2":"884d2a9510",
"assets/models/harbor3/utility_box.glb#image0":"e823e7a991",
"assets/models/harbor3/utility_box.glb#image1":"e3576c6c07",
"assets/models/harbor3/utility_box.glb#image2":"38afa062fa",
"assets/models/support/aircraft_v357.glb#image0":"7cebc05f7f",
"assets/models/support/aircraft_v357.glb#image1":"7b87ce1e6d",
"assets/models/weapons/ak47_lod.glb#image0":"ed9a3d37b4",
"assets/models/weapons/ak47_v430.glb#image0":"170adffb67",
"assets/models/weapons/aug_lod.glb#image0":"85f8685c0b",
"assets/models/weapons/frag_v343.glb#image0":"a24a70b388",
"assets/models/weapons/frag_v343.glb#image1":"d8c5238be4",
"assets/models/weapons/frag_v343.glb#image2":"72c48b4d5e",
"assets/models/weapons/m16_lod.glb#image0":"7b508fe629",
"assets/models/weapons/m16_lod.glb#image1":"5c9fa35db0",
"assets/models/weapons/m16_lod.glb#image2":"f0cbe7c936",
"assets/models/weapons/mp5_lod.glb#image0":"d01400371c",
"assets/models/weapons/mp5_lod.glb#image1":"5828ea322b",
"assets/models/weapons/scarl_lod.glb#image0":"fa3efa62bb",
"assets/models/weapons/usp_v430.glb#image0":"579bb83d72",
"assets/models/weapons/usp_v430.glb#image1":"9475641193",
"assets/models/weapons/vector_lod.glb#image0":"e7be2b702b",
"assets/operators/v327/albedo_1k.webp":"d991737951",
"assets/operators/v327/albedo_1kp.webp":"ba69b7dc7f",
"assets/operators/v327/albedo_2k.webp":"2bc4d03143",
"assets/operators/v327/normal_1k.webp":"c26dd09568",
"assets/operators/v327/normal_2k.webp":"155a1790e8",
"assets/operators/v327/orm_1k.webp":"90e9915823",
"assets/operators/v327/orm_2k.webp":"1583f39cc7",
"assets/operators/v390/uniform_albedo_1k.jpg":"e02cab3c99",
"assets/operators/v390/uniform_normal_1k.jpg":"d89baf57b1",
"assets/textures/endgame/bark_orm_512.jpg":"2bff5b45b2",
"assets/textures/endgame/bougainvillea_v342_512.webp":"bf08237d98",
"assets/textures/endgame/fir_v327_512.webp":"4b4c8625b3",
"assets/textures/endgame/grass_v327_512.webp":"34c10ee1f9",
"assets/textures/endgame/ground_macro.jpg":"2d1f622492",
"assets/textures/endgame/ground_macro_v350.webp":"78f8615967",
"assets/textures/endgame/ground_orm_512.jpg":"399c9db2ef",
"assets/textures/endgame/ivy_v350.webp":"79925afab0",
"assets/textures/endgame/planks_512.jpg":"9581c5cfc4",
"assets/textures/endgame/planks_orm_512.jpg":"593d3d630f",
"assets/textures/endgame/plaster_orm_512.jpg":"d18f151898",
"assets/textures/endgame/slab_512.jpg":"f403c52216",
"assets/textures/endgame/slab_orm_512.jpg":"094053b289",
"assets/textures/endgame/tarp.jpg":"cd886de88b",
"assets/textures/endgame/tin_orm_512.jpg":"6d96420f8f",
"assets/textures/endgame/turf_v327_512.webp":"9a9cb33cda",
"assets/textures/endgame/wall_macro_v350.webp":"f6c2c46fd1",
"assets/textures/endgame/wall_orm_512.jpg":"0f23c94017",
"assets/textures/endgame/wood_orm_512.jpg":"397ccf4978",
"assets/textures/lobby376/hangar.webp":"a01641a13c",
"assets/textures/lobby376/hangar_lo.webp":"fd8fb75c80",
"assets/textures/war_smoke_v341.webp":"8be1d2cde8"
};
  const at = (id) => `assets/ktx2/${id}.ktx2`, base = new URL('.', document.baseURI).href;
  const copy = (url) => { const [file, image] = String(url).replace(/^data:/, '').replace(base, '').split('#'); return FILES[file.split('?')[0] + (image ? '#' + image : '')]; };
  const isKtx = (b) => b instanceof Uint8Array && b[0] === 0xAB && b[1] === 0x4B && b[5] === 0x32;
  // The decoder comes down whole before the first picture: a worker that misses one of its files never answers.
  const part = (name, type) => fetch('vendor/ktx2/' + name, { signal: AbortSignal.timeout?.(8000) }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status)))).then((b) => URL.createObjectURL(new Blob([b], { type })));
  const js = 'text/javascript', decoder = typeof WebAssembly !== 'object' || new URLSearchParams(location.search).get('ktx') === '0' ? null
    : Promise.all([part('babylon.ktx2Decoder.js', js), part('msc_basis_transcoder.js', js), part('msc_basis_transcoder.wasm', 'application/wasm')]).catch((e) => { console.warn('Compressed pictures unavailable', e); return null; });
  window.hofKtx = async (B, engine) => {
    const caps = engine.getCaps(), K = B.KhronosTextureContainer2, L = B.GLTF2?.GLTFLoader, urls = await decoder;
    if (!urls || !K || engine.isWebGPU || !(caps.astc || caps.etc2 || caps.bptc || caps.s3tc)) return;
    [K.URLConfig.jsDecoderModule, K.URLConfig.jsMSCTranscoder, K.URLConfig.wasmMSCTranscoder] = urls;
    K.DefaultNumWorkers = 2;
    const make = engine._createTextureBase, put = K.prototype._createTexture;
    engine._transformTextureUrl = (url) => { const id = copy(url); return id ? at(id) : url; };
    engine._createTextureBase = function (...a) { if (isKtx(a[9])) a[13] = 'image/ktx2'; return make.apply(this, a); };
    K.prototype._createTexture = function (data, tex, ...rest) { const gamma = tex._gammaSpace; put.call(this, data, tex, ...rest); tex._gammaSpace = gamma; };// the game's own colour choice stays
    if (!L) return;
    const load = L.prototype.loadImageAsync;
    L.prototype.loadImageAsync = function (context, image) {
      const id = !image._data && copy(`${this._uniqueRootUrl}${this._fileName}#image${image.index}`);
      if (!id) return load.call(this, context, image);
      return image._data = fetch(at(id)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status)))).then((b) => new Uint8Array(b)).catch(() => { image._data = null; return load.call(this, context, image); });
    };
  };
})();
