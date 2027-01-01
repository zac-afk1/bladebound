// Bladebound in-level camera beats: two short cinematic moments, tap to skip.
// 1. The Bone Warden wakes: the camera pushes in toward the Warden.
// 2. The beacon lights: the camera turns to the flame.
// Controls never change: main.js only skips its normal camera while a beat runs.

import * as THREE from './vendor/three.module.js';

const smooth = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

export function createCameraBeats({ camera, player, enemies, world, onEnd }) {
  let beat = null;
  const _startPos = new THREE.Vector3();
  const _startLook = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _target = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _fwd = new THREE.Vector3();

  function begin(type, dur, target) {
    _startPos.copy(camera.position);
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _startLook.copy(camera.position).addScaledVector(_fwd, 10);
    beat = { type, t: 0, dur, target: target.clone() };
  }

  function trigger(type) {
    if (type === 'warden') {
      const b = enemies.getBoss();
      if (!b || b.dead) return false;
      begin('warden', 3.6, b.pos);
      return true;
    }
    if (type === 'beacon') {
      const def = world.getInfo().beacon;
      if (!def) return false;
      begin('beacon', 3.4, new THREE.Vector3(def.x, 0, def.z));
      return true;
    }
    return false;
  }

  function end() {
    if (!beat) return;
    beat = null;
    if (onEnd) onEnd();
  }

  /** Advance the beat. Returns true while the beat owns the camera. */
  function update(dt) {
    if (!beat) return false;
    beat.t += dt;
    if (beat.t >= beat.dur) { end(); return false; }
    const b = beat;
    const u = Math.min(1, b.t / b.dur);
    const enter = smooth(Math.min(1, b.t / 0.55));
    const drift = smooth(u);
    let tx = b.target.x, tz = b.target.z;
    if (b.type === 'warden') {
      // The Warden charges as it wakes, so the view follows its live spot.
      const boss = enemies.getBoss();
      if (boss && !boss.dead) { b.target.set(boss.pos.x, 0, boss.pos.z); tx = b.target.x; tz = b.target.z; }
    }
    // Camera sits on the hero side of the subject and pushes in toward it.
    let dx = player.pos.x - tx, dz = player.pos.z - tz;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) { dx = 0; dz = 1; } else { dx /= len; dz /= len; }
    let dist, height, lookY;
    let lift = false;
    if (b.type === 'warden') {
      // Push in toward the boss. Stay between the hero and the boss so the hero
      // never blocks the view when the two are close.
      const boss = enemies.getBoss();
      const big = !!(boss && boss.radius > 0.9);
      if ((camera.aspect || 1) < 0.8) {
        // Portrait: a high, wide shot over the arena so the hero and the big boss
        // both fit the narrow frame. It flies above the walls, so no floor clamp.
        dist = Math.min(len * 0.5, 2.6) + 5.0;
        height = 15.5 - 2.0 * drift;
        lookY = 0.6;
        lift = true;
      } else {
        dist = Math.min(6.8 - 1.4 * drift, Math.max(big ? 4.2 : 3.6, len * 0.8));
        height = 4.6 - 0.5 * drift + (big ? 0.4 : 0);
        lookY = big ? 1.7 : 1.6;
      }
    } else {
      dist = Math.max(4.4, 7.6 - 1.3 * drift);
      height = 4.8 - 0.6 * drift;
      lookY = 2.35;
    }
    let cx = tx + dx * dist, cz = tz + dz * dist;
    // Keep the camera inside the room: step in until its spot is open floor.
    if (!lift) {
      for (let i = 0; i < 6 && !world.isWalkable(cx, cz, 0.25); i++) {
        dist *= 0.8;
        cx = tx + dx * dist;
        cz = tz + dz * dist;
      }
    }
    _pos.set(cx, height, cz);
    _target.set(tx, lookY, tz);
    _pos.lerpVectors(_startPos, _pos, enter);
    _look.lerpVectors(_startLook, _target, enter);
    camera.position.copy(_pos);
    camera.lookAt(_look);
    return true;
  }

  /** Tap to skip: hand the camera back to the normal follow camera. */
  function skip() { end(); }

  /** Drop a beat without blending back (leaving the level, opening a panel). */
  function cancel() { beat = null; }

  function info() {
    return beat ? { type: beat.type, t: Number(beat.t.toFixed(2)), dur: beat.dur } : null;
  }

  return { trigger, update, skip, cancel, active: () => !!beat, info };
}
