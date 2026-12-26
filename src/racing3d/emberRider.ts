import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export async function loadGlbRider(url: string) {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.76});
  const meshes = new Map<string, THREE.Mesh>();
  scene.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.material.dispose();
      node.material = material;
      node.castShadow = true;
      meshes.set(node.name, node);
    }
  });
  return {
    dispose() {
      material.dispose();
      meshes.forEach(mesh => mesh.geometry.dispose());
    },
    mount(groups: Record<string, THREE.Object3D>, limbs: Record<string, THREE.Mesh>, hide: THREE.Object3D[]) {
      const names = [...Object.keys(groups), ...Object.keys(limbs)];
      if (names.some(name => !meshes.has(name))) throw Error('Incomplete Ember model');
      const restore: (() => void)[] = [];
      for (const obj of hide) {
        const visible = obj.visible;
        obj.visible = false;
        restore.push(() => { obj.visible = visible; });
      }
      for (const [name, parent] of Object.entries(groups)) {
        const part = meshes.get(name)!;
        parent.add(part);
        restore.push(() => part.removeFromParent());
      }
      // IK scales each segment along local Y, with endpoints at +/- 0.5.
      for (const [name, limb] of Object.entries(limbs)) {
        const {geometry, material: original} = limb;
        limb.geometry = meshes.get(name)!.geometry;
        if (name.startsWith('Hand_') && !limb.geometry.userData.wristOrigin) {
          limb.geometry.translate(0, -0.033, 0.043);
          limb.geometry.userData.wristOrigin = true;
        }
        limb.material = material;
        restore.push(() => { limb.geometry = geometry; limb.material = original; });
      }
      return () => restore.forEach(fn => fn());
    }
  };
}

export function loadEmber() {
  return loadGlbRider('/models/ember-rider.glb');
}

export function loadKwanjai() {
  return loadGlbRider('/models/kwanjai-rider.glb');
}

export function loadAlis() {
  return loadGlbRider('/models/alis-rider.glb');
}

export function loadBigbo() {
  return loadGlbRider('/models/bigbo-rider.glb');
}
