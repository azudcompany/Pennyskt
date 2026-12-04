// Prendas en 3D armadas en Blender (.glb comprimido con Draco): las comparten la entrada (store3d.js)
// y la escena de cada perchero (rack3d.js). Cada archivo se baja una sola vez.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let loader = null;
const cache = new Map();
function gltfLoader() {
  if (!loader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/libs/draco/gltf/');
    loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
  }
  return loader;
}

// Devuelve la prenda con el centro de arriba en el origen y 1 de alto (se escala al alto de cada perchero).
// w y d son el ancho y el espesor en esa misma escala.
export function loadGarment(url) {
  if (!cache.has(url)) {
    cache.set(url, (async () => {
      const g = await gltfLoader().loadAsync(url);
      g.scene.updateMatrixWorld(true);
      const geos = [], maps = [];
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
        geos.push(geo);
        const m = o.material;
        for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
        maps.push({ map: m.map, normalMap: m.normalMap || null, normalScale: m.normalScale ? m.normalScale.clone() : new THREE.Vector2(1, 1) });
      });
      const geo = mergeGeometries(geos, true);
      geo.computeBoundingBox();
      const bb = geo.boundingBox, h = bb.max.y - bb.min.y;
      geo.translate(-(bb.max.x + bb.min.x) / 2, -bb.max.y, -(bb.max.z + bb.min.z) / 2);
      geo.scale(1 / h, 1 / h, 1 / h);
      geo.computeBoundingSphere();
      return { geo, maps, w: (bb.max.x - bb.min.x) / h, d: (bb.max.z - bb.min.z) / h };
    })());
  }
  return cache.get(url);
}

// Tela: color de la foto + relieve (arrugas, costuras, rib de puños y cintura).
export function garmentMaterials(maps, opts = {}) {
  return maps.map((t) => new THREE.MeshPhysicalMaterial({
    map: t.map, normalMap: t.normalMap, normalScale: t.normalScale,
    roughness: 0.92, metalness: 0, sheen: 0.22, sheenRoughness: 0.9, sheenColor: new THREE.Color('#fff3e2'), ...opts,
  }));
}
