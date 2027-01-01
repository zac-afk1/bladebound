// Bladebound opening cutscene: three short shots built from the game's own three.js scene
// and the models that are already loaded. No video files, no new assets.
// Plays on New Game only (main.js), before the opening card and Hearthhold.
// Captions and the title come from STORY.cutscene in js/story.js.
// A tap or any key skips it at once and goes straight into the game.

import * as THREE from './vendor/three.module.js';
import * as models from './models.js';
import { STORY } from './story.js';

const CS = STORY.cutscene;
const SHOT_A = 5.8; // aerial Emberdeep, beacons go dark
const SHOT_B = 5.2; // Hearthhold, last fire, camera sinks
const SHOT_C = 5.8; // Ember Gate doors swing open, title fades in
const TOTAL = SHOT_A + SHOT_B + SHOT_C;
const FADE = 0.45;
const SET_A = new THREE.Vector3(-120, 0, 0);
const SET_C = new THREE.Vector3(0, 0, -95);
// Where the hero stands for the Hearthhold shot: the gap in the south parapet at the cliff edge.
export const HERO_SPOT = { x: -1, z: 10.4 };

function lam(color, opts) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
}

function addBox(g, mat, w, h, d, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  g.add(m);
  return m;
}

function addCyl(g, mat, rTop, rBot, h, x, y, z, seg = 7) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function addCone(g, mat, r, h, x, y, z, seg = 6) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function smooth(x) { const c = clamp01(x); return c * c * (3 - 2 * c); }
function lerp(a, b, t) { return a + (b - a) * t; }

export function createCutscene({ scene, camera, hub, world, player, onFinish }) {
  let active = false;
  let built = false;
  let t = 0;
  let shot = -1;
  let skipped = false;

  // ------------------------------------------------------------ DOM overlay
  const root = document.getElementById('game-root') || document.body;
  const layer = document.createElement('div');
  layer.id = 'cutscene';
  layer.className = 'cutscene is-hidden';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = `
    <div class="cs-bar cs-bar-top" aria-hidden="true"></div>
    <div class="cs-bar cs-bar-bottom" aria-hidden="true"></div>
    <div class="cs-caption-wrap" id="cs-caption-wrap">
      <p class="cs-kicker"></p>
      <p class="cs-caption" id="cs-caption"></p>
    </div>
    <div class="cs-title-wrap" id="cs-title-wrap">
      <span class="cs-title-kicker"></span>
      <h2 class="cs-title"></h2>
    </div>
    <div class="cs-fade" id="cs-fade" aria-hidden="true"></div>
    <div class="cs-skip"><span id="cs-skip-text"></span></div>`;
  root.appendChild(layer);
  const captionWrap = layer.querySelector('#cs-caption-wrap');
  const captionEl = layer.querySelector('#cs-caption');
  const captionKicker = layer.querySelector('.cs-kicker');
  const titleWrap = layer.querySelector('#cs-title-wrap');
  const titleKicker = layer.querySelector('.cs-title-kicker');
  const titleEl = layer.querySelector('.cs-title');
  const fadeEl = layer.querySelector('#cs-fade');
  const skipText = layer.querySelector('#cs-skip-text');
  captionKicker.textContent = CS.kicker;
  captionEl.textContent = CS.captions[0] || '';
  titleKicker.textContent = CS.kicker;
  titleEl.textContent = CS.title;
  skipText.textContent = CS.skip;

  // ------------------------------------------------------------ 3D sets
  const groupA = new THREE.Group();
  groupA.name = 'cutscene-emberdeep';
  groupA.position.copy(SET_A);
  groupA.visible = false;
  scene.add(groupA);
  const groupC = new THREE.Group();
  groupC.name = 'cutscene-gate';
  groupC.position.copy(SET_C);
  groupC.visible = false;
  scene.add(groupC);

  // Per-frame animated pieces.
  const beaconsA = [];
  const torchesC = [];
  let doorL = null, doorR = null;
  let portalOuter = null, portalInner = null, gateLight = null;

  function buildSetA() {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), lam(0x111c31));
    ground.rotation.x = -Math.PI / 2;
    groupA.add(ground);
    // Low ridges and far towers: dark shapes that read as a sleeping land at night.
    const hill = lam(0x15203a);
    const hillFar = lam(0x101a30);
    addCone(groupA, hill, 16, 7, -26, 3.4, -14, 6);
    addCone(groupA, hill, 13, 6, 27, 3.0, -22, 6);
    addCone(groupA, hill, 18, 8, 4, 3.9, -40, 7);
    addCone(groupA, hillFar, 12, 6, -22, 2.9, -34, 6);
    addCone(groupA, hillFar, 11, 5, 24, 2.4, -38, 6);
    // The Hollow King's keep on the far ridge.
    const keep = lam(0x121b30);
    addCyl(groupA, keep, 2.2, 3.0, 11, -3, 9.0, -34, 6);
    addCone(groupA, keep, 3.4, 4.0, -3, 16.5, -34, 6);
    addBox(groupA, keep, 2.0, 7, 2.0, 2.2, 7.5, -35, 0.4);
    addBox(groupA, keep, 1.4, 5, 1.4, -7.5, 6.2, -32, -0.3);

    // Four beacons in a loose line along the valley. The last one is Hearthhold's.
    const spots = [[-4.6, 0, 1.5], [4.0, 0, -6.5], [-3.4, 0, -14.0], [4.4, 0, -20.5]];
    const stone = lam(0x3a4560);
    const dark = lam(0x232b3d);
    const iron = lam(0x2a3042);
    for (let i = 0; i < spots.length; i++) {
      const [x, , z] = spots[i];
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      addBox(g, dark, 1.9, 0.5, 1.9, 0, 0.25, 0);
      addCyl(g, stone, 0.42, 0.66, 2.2, 0, 1.6, 0, 6);
      addCyl(g, iron, 0.82, 0.5, 0.46, 0, 2.86, 0, 7);
      const flame = new THREE.Group();
      flame.position.y = 3.05;
      const outerMat = lam(0xff7a22, { emissive: 0xff5a12, emissiveIntensity: 1.1 });
      const innerMat = lam(0xffd35a, { emissive: 0xffb52e, emissiveIntensity: 1.2 });
      addCone(flame, outerMat, 0.46, 1.35, 0, 0.66, 0, 5);
      addCone(flame, innerMat, 0.26, 0.86, 0.05, 0.54, 0.05, 5);
      g.add(flame);
      const emberMat = lam(0x5c1f12, { emissive: 0xff6a22, emissiveIntensity: 1.0 });
      const ember = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), emberMat);
      ember.position.y = 3.0;
      g.add(ember);
      const light = new THREE.PointLight(0xff8a3c, 24, 34, 2);
      light.position.y = 3.6;
      g.add(light);
      groupA.add(g);
      beaconsA.push({ flame, ember, light, phase: i * 1.7 });
    }
    // A tiny cluster of rooftops around the last beacon: Hearthhold in the distance.
    const roof = lam(0x1b2233);
    const roofLit = lam(0x2c3348);
    addBox(groupA, roof, 1.6, 1.1, 1.6, 6.2, 0.55, -19.4, 0.3);
    addBox(groupA, roofLit, 1.3, 1.4, 1.3, 5.6, 0.7, -22.2, -0.4);
    addBox(groupA, roof, 1.2, 0.9, 1.2, 7.6, 0.45, -21.8, 0.7);
    addBox(groupA, roof, 1.4, 1.0, 1.4, 2.9, 0.5, -22.0, 0.2);
  }

  function buildSetC() {
    const floorMat = lam(0x2b3448);
    const wallMat = lam(0x0d1526);
    const dark = lam(0x1c2334);
    addBox(groupC, floorMat, 28, 0.5, 26, 0, -0.25, 1.5);
    // Dark cliff face behind the gate so the opening reads as a doorway into the dark.
    addBox(groupC, wallMat, 30, 13, 3.0, 0, 6.0, -3.1);
    addBox(groupC, dark, 5.2, 8.6, 1.6, -6.0, 4.3, -1.6, 0.12);
    addBox(groupC, dark, 5.6, 9.4, 1.6, 6.4, 4.7, -1.6, -0.1);
    addCone(groupC, wallMat, 4.6, 5.0, -9.5, 2.5, 0.5, 6);
    addCone(groupC, wallMat, 4.0, 4.4, 9.8, 2.2, 0.2, 6);
    // The Ember Gate frame (existing model).
    const frame = models.makeDoorFrame(4.4, 4.8);
    frame.position.set(0, 0, 0);
    groupC.add(frame);
    // Torches on either side of the gate (existing model).
    for (const sx of [-3.5, 3.5]) {
      const torch = models.makeTorch();
      torch.position.set(sx, 0, 1.9);
      groupC.add(torch);
      torchesC.push({ flame: torch.userData.flame, phase: sx });
    }
    // Glowing portal behind the doors: the dark inside the Ashen Gate.
    portalOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 4.5),
      new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.1, depthWrite: false })
    );
    portalOuter.position.set(0, 2.35, -1.1);
    groupC.add(portalOuter);
    portalInner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 3.2),
      new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.08, depthWrite: false })
    );
    portalInner.position.set(0, 2.1, -1.05);
    groupC.add(portalInner);
    gateLight = new THREE.PointLight(0xffa050, 0, 20, 2);
    gateLight.position.set(0, 2.6, 0.4);
    groupC.add(gateLight);

    // Two door leaves on hinges, swinging away from the camera.
    const wood = lam(0x5a4636);
    const band = lam(0x2f3648);
    const gold = lam(0xc8963e, { emissive: 0x3a2408, emissiveIntensity: 0.6 });
    const rune = lam(0xffc46a, { emissive: 0xffa430, emissiveIntensity: 0.9 });
    const makeLeaf = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.87, 0, 0.12);
      const leaf = new THREE.Group();
      leaf.position.x = side * -0.93;
      addBox(leaf, wood, 1.86, 4.5, 0.24, 0, 2.3, 0);
      for (const y of [0.5, 1.7, 2.9, 4.1]) addBox(leaf, band, 1.9, 0.18, 0.3, 0, y, 0);
      addBox(leaf, gold, 0.14, 4.3, 0.28, side * -0.86, 2.3, 0);
      for (let i = 0; i < 3; i++) addBox(leaf, rune, 0.9 - i * 0.14, 0.08, 0.05, side * 0.06, 1.15 + i * 0.42, 0.145);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), gold);
      ring.position.set(side * 0.72, 1.95, 0.16);
      leaf.add(ring);
      pivot.add(leaf);
      groupC.add(pivot);
      return pivot;
    };
    doorL = makeLeaf(-1);
    doorR = makeLeaf(1);

    // Banner over the gate (existing model, hung from the frame top).
    const banner = models.makeBanner();
    banner.position.set(0, 6.9, 0.35);
    banner.scale.setScalar(1.05);
    groupC.add(banner);
  }

  function ensureBuilt() {
    if (built) return;
    built = true;
    buildSetA();
    buildSetC();
  }

  // ------------------------------------------------------------ scene state per shot
  const _look = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _v0 = new THREE.Vector3();
  const _v1 = new THREE.Vector3();
  const _l0 = new THREE.Vector3();
  const _l1 = new THREE.Vector3();

  function fitK() {
    const a = camera.aspect || 1;
    return Math.max(1, Math.min(2.1, 0.95 / a));
  }

  // Narrow screens pull the hub shot back a little less, so the town stays close.
  function hubK() { return 1 + (fitK() - 1) * 0.3; }

  function sceneMode(kind) {
    if (kind === 'hub') {
      hub.setHubVisible(true);
      world.setLevelVisible(false);
      scene.background.setHex(hub.getNightColor());
      scene.fog.color.setHex(hub.getNightColor());
      const k = hubK();
      scene.fog.near = 26 * (0.7 + 0.3 * k);
      scene.fog.far = 74 * k;
    } else {
      hub.setHubVisible(false);
      world.setLevelVisible(false);
      scene.background.setHex(0x060a15);
      scene.fog.color.setHex(0x060a15);
      scene.fog.near = 34;
      scene.fog.far = 128;
    }
  }

  // Camera helper: look at a point, with the camera offset scaled for narrow screens.
  function setCam(base, l0, p0, l1, p1, e, kOverride) {
    _l0.copy(l0); _l1.copy(l1);
    _v0.copy(p0); _v1.copy(p1);
    if (base) { _l0.add(base); _l1.add(base); _v0.add(base); _v1.add(base); }
    _look.lerpVectors(_l0, _l1, e);
    _pos.lerpVectors(_v0, _v1, e);
    const k = kOverride || fitK();
    if (k > 1.001) _pos.sub(_look).multiplyScalar(k).add(_look);
    camera.position.copy(_pos);
    camera.lookAt(_look);
    camera.updateMatrixWorld();
  }

  const CAM_A = {
    l0: new THREE.Vector3(-0.2, 1.4, -9), p0: new THREE.Vector3(1.6, 27, 16),
    l1: new THREE.Vector3(-0.2, 1.6, -10.5), p1: new THREE.Vector3(0.6, 15.5, 6.0),
  };
  // Hearthhold: start high over the gatehouse looking down the hero, fire and town,
  // then sink toward the town along the same line.
  const CAM_B = {
    l0: new THREE.Vector3(-1, 1.8, -1), p0: new THREE.Vector3(-1, 19, 31),
    l1: new THREE.Vector3(-1, 1.2, 5.0), p1: new THREE.Vector3(-1, 11.7, 22.5),
  };
  const CAM_C = {
    l0: new THREE.Vector3(0, 3.7, -1), p0: new THREE.Vector3(0, 4.2, 17.5),
    l1: new THREE.Vector3(0, 3.0, -1.5), p1: new THREE.Vector3(0, 2.7, 8.6),
  };

  // ------------------------------------------------------------ per-shot animation
  function updateA(lt) {
    for (let i = 0; i < beaconsA.length; i++) {
      const b = beaconsA[i];
      if (i < 3) {
        // The first three beacons go dark one by one; the light shrinks to embers.
        const start = 0.9 + i * 1.15;
        const p = clamp01((lt - start) / 1.25);
        const out = 1 - p;
        b.flame.scale.setScalar(Math.max(0.02, out));
        b.flame.visible = p < 0.97;
        b.light.intensity = 1.2 + 22.8 * out * out;
        b.ember.material.emissiveIntensity = 0.3 + 0.9 * out;
        const s = 0.72 + 0.45 * out + Math.sin(lt * 7 + b.phase) * 0.04;
        b.ember.scale.setScalar(s);
      } else {
        // Hearthhold's fire is the one that still burns.
        const f = 1 + Math.sin(lt * 9 + b.phase) * 0.07 + Math.sin(lt * 17.3 + b.phase) * 0.03;
        b.flame.scale.set(f, 1 + (f - 1) * 2.2, f);
        b.flame.rotation.y = lt * 0.9;
        b.light.intensity = 24 * (0.9 + 0.1 * Math.sin(lt * 11 + b.phase));
        b.ember.material.emissiveIntensity = 1.0;
      }
    }
  }

  function updateC(lt) {
    const p = clamp01((lt - 0.9) / 2.7);
    const open = p * p * (3 - 2 * p);
    doorL.rotation.y = open * 1.75;
    doorR.rotation.y = -open * 1.75;
    portalOuter.material.opacity = 0.1 + 0.62 * open;
    portalInner.material.opacity = 0.08 + 0.72 * open;
    gateLight.intensity = 1.5 + 24 * open;
    for (let i = 0; i < torchesC.length; i++) {
      const tc = torchesC[i];
      if (!tc.flame) continue;
      const f = 1 + Math.sin(lt * 10 + tc.phase) * 0.08 + Math.sin(lt * 19 + tc.phase * 2) * 0.04;
      tc.flame.scale.set(f, f * 1.1, f);
      tc.flame.rotation.y = lt + tc.phase;
    }
  }

  // Title "The Ashen Gate" fades in during the last shot, after the doors start to move.
  function titleAlpha(lt) {
    const a = clamp01((lt - 2.0) / 1.1);
    return smooth(a);
  }
  let shownTitle = -1;
  function updateTitle(lt) {
    const a = shot === 2 ? titleAlpha(lt) : 0;
    const q = Math.round(a * 50) / 50;
    if (q === shownTitle) return;
    shownTitle = q;
    titleWrap.style.opacity = q.toFixed(2);
  }

  // ------------------------------------------------------------ shot switching
  function setShot(idx) {
    if (idx === shot) return;
    shot = idx;
    captionEl.textContent = CS.captions[idx] || '';
    groupA.visible = idx === 0;
    groupC.visible = idx === 2;
    if (idx === 1) sceneMode('hub');
    else sceneMode('night');
  }

  // ------------------------------------------------------------ skip handling
  function onPointer(e) {
    if (!active) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    skipped = true;
    finish(true);
  }
  function onKey(e) {
    if (!active) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    skipped = true;
    finish(true);
  }
  function listen(on) {
    if (on) {
      window.addEventListener('pointerdown', onPointer, true);
      window.addEventListener('keydown', onKey, true);
    } else {
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey, true);
    }
  }

  function cleanup() {
    active = false;
    listen(false);
    layer.classList.add('is-hidden');
    layer.setAttribute('aria-hidden', 'true');
    groupA.visible = false;
    groupC.visible = false;
    shownTitle = -1;
    titleWrap.style.opacity = '0';
    fadeEl.style.opacity = '1';
    captionWrap.style.opacity = '1';
  }

  function finish(wasSkipped) {
    if (!active) return;
    cleanup();
    hub.setHubVisible(false);
    world.setLevelVisible(false);
    if (onFinish) onFinish(!!wasSkipped);
  }

  // ------------------------------------------------------------ public API
  function start() {
    ensureBuilt();
    active = true;
    skipped = false;
    t = 0;
    shot = -1;
    shownTitle = -1;
    layer.classList.remove('is-hidden');
    layer.setAttribute('aria-hidden', 'false');
    captionWrap.style.opacity = '1';
    fadeEl.style.opacity = '1';
    titleWrap.style.opacity = '0';
    listen(true);
    setShot(0);
    updateA(0);
    setCam(SET_A, CAM_A.l0, CAM_A.p0, CAM_A.l1, CAM_A.p1, 0);
  }

  /** Stop without a callback (leaving to the title screen). */
  function stop() {
    if (!active) return;
    cleanup();
    hub.setHubVisible(false);
    world.setLevelVisible(false);
  }

  function update(dt) {
    if (!active) return;
    t += dt;
    if (t >= TOTAL) { finish(false); return; }
    const idx = t < SHOT_A ? 0 : (t < SHOT_A + SHOT_B ? 1 : 2);
    setShot(idx);
    const lt = idx === 0 ? t : (idx === 1 ? t - SHOT_A : t - SHOT_A - SHOT_B);
    const dur = idx === 0 ? SHOT_A : (idx === 1 ? SHOT_B : SHOT_C);
    const u = clamp01(lt / dur);
    if (idx === 0) {
      updateA(lt);
      setCam(SET_A, CAM_A.l0, CAM_A.p0, CAM_A.l1, CAM_A.p1, smooth(u));
    } else if (idx === 1) {
      hub.update(dt);
      setCam(null, CAM_B.l0, CAM_B.p0, CAM_B.l1, CAM_B.p1, smooth(u), hubK());
    } else {
      updateC(lt);
      setCam(SET_C, CAM_C.l0, CAM_C.p0, CAM_C.l1, CAM_C.p1, smooth(u));
    }
    updateTitle(lt);

    // Fade in at the start, out and in between shots, and out at the end.
    let fade = 0;
    fade = Math.max(fade, 1 - t / FADE);
    for (const edge of [SHOT_A, SHOT_A + SHOT_B]) fade = Math.max(fade, 1 - Math.abs(t - edge) / FADE);
    fade = Math.max(fade, 1 - (TOTAL - t) / FADE);
    fade = clamp01(fade);
    const fo = fade.toFixed(2);
    fadeEl.style.opacity = fo;
    // Hide the caption block while the big title is on screen, so the two never overlap.
    const cap = Math.max(0, 1 - fade * 1.05) * (1 - Math.min(1, (shot === 2 ? titleAlpha(lt) : 0) * 6));
    captionWrap.style.opacity = cap.toFixed(2);
  }

  function info() {
    return {
      active,
      t: Number(t.toFixed(2)),
      shot,
      total: TOTAL,
      skipped,
      caption: captionEl.textContent,
      titleOpacity: titleWrap.style.opacity,
    };
  }

  return { start, stop, update, info };
}
