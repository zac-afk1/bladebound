// Bladebound shared GLB pipeline (js/glb.js).
// Needs an import map on the page (see index.html):
//   { "imports": { "three": "./js/vendor/three.module.js", "three/addons/": "./js/vendor/" } }
//
// API (every function fails softly unless noted):
//   loadGLB(url, onProgress?) -> Promise<{ scene, clips, url } | null>
//     Loads a .glb (or .gltf) with Three.js GLTFLoader. Never throws: on any
//     error it logs a warning and resolves to null, so callers can fall back
//     to the code-built art. onProgress is an optional (0..1) callback.
//   cloneGLB(model) -> THREE.Object3D | null
//     Returns a skeleton-safe copy of model.scene (or of a scene Object3D).
//     Clones get their own bones and skeleton, so two copies animate
//     independently even when they share one mixer's clips. Shares geometry
//     and materials with the source. Returns null on bad input.
//   playClip(mixer, clips, name, options?) -> THREE.AnimationAction | null
//     Finds the named clip and plays it on the mixer. options:
//       loop    true (default) = repeat, false = play once and hold the last frame
//       fade    seconds to crossfade from the previous clip (default 0)
//       timeScale speed multiplier (default 1)
//       restart true (default) = restart even if this clip is already playing
//     The previous action on the same mixer is crossfaded out or stopped.
//     Returns the action, or null if the clip is missing or the mixer is bad.
//   stopClip(mixer, fade?) -> void
//     Stops (and optionally fades out) the clip that playClip last started on
//     this mixer. Fails softly.
//   disposeGLB(resource, mixer?) -> void
//     Frees GPU memory: geometries, materials and textures found under
//     resource.scene / resource (a loaded model or a single copy). Pass the
//     mixer too to stop and clear its actions. Geometry and materials are
//     shared by clones, so call this only after every copy is removed.
//     Fails softly.
'use strict';

import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';

let LoaderClass = null;
const currentActions = new WeakMap();

async function getLoader() {
  if (!LoaderClass) {
    const mod = await import('three/addons/loaders/GLTFLoader.js');
    LoaderClass = mod.GLTFLoader;
  }
  const loader = new LoaderClass();
  loader.setCrossOrigin('anonymous');
  return loader;
}

export async function loadGLB(url, onProgress) {
  if (!url || typeof url !== 'string') {
    console.warn('[glb] loadGLB needs a url string');
    return null;
  }
  try {
    const loader = await getLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        url,
        resolve,
        (ev) => {
          if (typeof onProgress === 'function' && ev && ev.total > 0) {
            try { onProgress(Math.min(1, ev.loaded / ev.total)); } catch (e) { /* ignore */ }
          }
        },
        reject
      );
    });
    if (!gltf || !gltf.scene) throw new Error('file has no scene');
    const clips = Array.isArray(gltf.animations) ? gltf.animations : [];
    gltf.scene.updateMatrixWorld(true);
    return { scene: gltf.scene, clips, url };
  } catch (err) {
    console.warn('[glb] load failed, using fallback:', url, err && err.message ? err.message : err);
    return null;
  }
}

export function cloneGLB(model) {
  try {
    const source = model && model.scene ? model.scene : model;
    if (!source || !source.isObject3D) throw new Error('no scene to clone');
    return skeletonClone(source);
  } catch (err) {
    console.warn('[glb] clone failed:', err && err.message ? err.message : err);
    return null;
  }
}

export function playClip(mixer, clips, name, options = {}) {
  try {
    if (!mixer || typeof mixer.clipAction !== 'function') throw new Error('bad mixer');
    const list = Array.isArray(clips) ? clips : [];
    const clip = THREE.AnimationClip.findByName(list, name);
    if (!clip) {
      console.warn('[glb] clip not found:', name);
      return null;
    }
    const loop = options.loop !== false;
    const fade = Math.max(0, Number(options.fade) || 0);
    const timeScale = Number.isFinite(options.timeScale) ? options.timeScale : 1;
    const restart = options.restart !== false;
    const prev = currentActions.get(mixer) || null;
    const action = mixer.clipAction(clip);
    if (prev === action && !restart && action.isRunning()) {
      action.setEffectiveTimeScale(timeScale);
      return action;
    }
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.setEffectiveTimeScale(timeScale);
    action.setEffectiveWeight(1);
    action.play();
    if (prev && prev !== action) {
      if (fade > 0) action.crossFadeFrom(prev, fade, false);
      else prev.stop();
    }
    currentActions.set(mixer, action);
    return action;
  } catch (err) {
    console.warn('[glb] playClip failed:', err && err.message ? err.message : err);
    return null;
  }
}

export function stopClip(mixer, fade = 0) {
  try {
    if (!mixer) return;
    const prev = currentActions.get(mixer);
    if (!prev) return;
    const f = Math.max(0, Number(fade) || 0);
    if (f > 0) {
      prev.fadeOut(f);
      currentActions.delete(mixer);
    } else {
      prev.stop();
      currentActions.delete(mixer);
    }
  } catch (err) {
    console.warn('[glb] stopClip failed:', err && err.message ? err.message : err);
  }
}

export function disposeGLB(resource, mixer = null) {
  try {
    if (mixer) {
      const prev = currentActions.get(mixer);
      if (prev) { try { prev.stop(); } catch (e) { /* ignore */ } }
      currentActions.delete(mixer);
      try { mixer.stopAllAction(); } catch (e) { /* ignore */ }
      try { if (resource && (resource.scene || resource.isObject3D)) mixer.uncacheRoot(resource.scene || resource); } catch (e) { /* ignore */ }
    }
    const root = resource && resource.scene ? resource.scene : resource;
    if (!root || !root.traverse) return;
    const gone = new Set();
    const dropMaterial = (mat) => {
      if (!mat || gone.has(mat)) return;
      gone.add(mat);
      for (const key of Object.keys(mat)) {
        const val = mat[key];
        if (val && val.isTexture && !gone.has(val)) {
          gone.add(val);
          try { val.dispose(); } catch (e) { /* ignore */ }
        }
      }
      try { mat.dispose(); } catch (e) { /* ignore */ }
    };
    root.traverse((obj) => {
      if (obj.geometry && !gone.has(obj.geometry)) {
        gone.add(obj.geometry);
        try { obj.geometry.dispose(); } catch (e) { /* ignore */ }
      }
      if (obj.isSkinnedMesh && obj.skeleton && typeof obj.skeleton.dispose === 'function') {
        try { obj.skeleton.dispose(); } catch (e) { /* ignore */ }
      }
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(dropMaterial);
        else dropMaterial(obj.material);
      }
    });
  } catch (err) {
    console.warn('[glb] dispose failed:', err && err.message ? err.message : err);
  }
}
