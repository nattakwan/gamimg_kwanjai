import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterState } from '../../types/game';

export type GlbCharacterId = 'ember' | 'kwanjai' | 'alis' | 'bigbo';

export function getGlbCharacterId(char?: Partial<CharacterState> | null): GlbCharacterId {
  if (!char) return 'kwanjai';
  if (char.ember) return 'ember';
  const isGirl = char.gender === 'cadet_girl' || char.bodyType === 'girl';
  const outfitType = char.jacketStyle || 'adventurer_shirt';
  if (isGirl && (outfitType === 'tech_hoodie' || char.archetype === 'tech_girl')) return 'kwanjai';
  if (char.archetype === 'professor' || outfitType === 'tweed_professor') return 'bigbo';
  if (char.archetype === 'adventurer' || (!isGirl && outfitType === 'adventurer_shirt')) return 'alis';
  return 'kwanjai';
}

export function getGlbPreviewUrl(id: GlbCharacterId): string {
  return `/models/${id}-preview.png`;
}

export function isKwanjaiGlb(char?: Partial<CharacterState> | null): boolean {
  return getGlbCharacterId(char) === 'kwanjai';
}

// Keep the regular character visible until the complete replacement is ready.
export function showGlbStanding(group: THREE.Group, url: string, offsetY = 0) {
  let cancelled = false;
  let model: THREE.Group | undefined;
  const dispose = (root: THREE.Group) => root.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
      else obj.material.dispose();
    }
  });
  new GLTFLoader().load(url, ({scene}) => {
    if (cancelled) return dispose(scene);
    model = scene;
    scene.position.y = offsetY;
    group.children.forEach(child => { child.visible = false; });
    group.add(scene);
  }, undefined, error => console.warn('Character GLB preview unavailable:', url, error));
  return () => {
    cancelled = true;
    if (model) {
      model.removeFromParent();
      dispose(model);
    }
  };
}

export function showGlbCharacter(group: THREE.Group, id: GlbCharacterId, offsetY = 0) {
  return showGlbStanding(group, `/models/${id}-standing.glb`, offsetY);
}

export function showEmber(group: THREE.Group, offsetY = 0) {
  return showGlbCharacter(group, 'ember', offsetY);
}

export function showKwanjai(group: THREE.Group, offsetY = 0) {
  return showGlbCharacter(group, 'kwanjai', offsetY);
}

export function showAlis(group: THREE.Group, offsetY = 0) {
  return showGlbCharacter(group, 'alis', offsetY);
}
