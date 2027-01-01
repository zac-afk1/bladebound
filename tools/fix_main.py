import subprocess

BASE = '44fca9677462186e9fa97d381740e67b3b31b324^'
old = subprocess.check_output(['git', 'show', BASE + ':js/main.js']).decode('utf-8')

pairs = []

pairs.append((r'''import { STORY } from './story.js';
import * as hub from './hub.js';
import { createHubUI } from './hub-ui.js';''', r'''import { STORY, levelStory, levelCard } from './story.js';
import * as hub from './hub.js';
import { createHubUI } from './hub-ui.js';
import { createCutscene, HERO_SPOT } from './cutscene.js';
import { createCameraBeats } from './cam-beats.js';
import { createTablets } from './tablets.js';'''))

pairs.append((r'''let mode = 'title';
let pausedFrom = 'playing';''', r'''// Opening cutscene (New Game only), in-level camera beats and the lore tablet panel.
const cutscene = createCutscene({ scene, camera, hub, world, player, onFinish: (wasSkipped) => afterCutscene(wasSkipped) });
const _beatFwd = new THREE.Vector3();
const camBeats = createCameraBeats({
  camera, player, enemies, world,
  onEnd: () => {
    // Continue the follow camera from where the beat left the view.
    camPos.copy(camera.position);
    _beatFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    camLook.copy(camera.position).addScaledVector(_beatFwd, 12);
  },
});
const tablets = createTablets({
  onOpen: () => {
    if (mode !== 'playing') return;
    camBeats.cancel();
    mode = 'tablet';
    resetInput();
    document.body.classList.remove('tablet-near');
  },
  onClose: () => {
    if (mode !== 'tablet') return;
    mode = 'playing';
    nearTablet = null;
    resetInput();
    last = performance.now();
  },
});
let nearTablet = null;

let mode = 'title';
let pausedFrom = 'playing';'''))

pairs.append((r'''function updateCamera(dt, snap = false) {
const aspect = camera.aspect;''', r'''function updateCamera(dt, snap = false) {
// A short camera beat (Warden wake, beacon light) owns the camera while it runs.
if (!snap && camBeats.update(dt)) return;
const aspect = camera.aspect;'''))

pairs.append((r'''slashGroup.visible = false;
const level = world.getLevel();
const spawns = world.getSpawns()''', r'''slashGroup.visible = false;
nearTablet = null;
tablets.setNear(null);
document.body.classList.remove('tablet-near');
const level = world.getLevel();
const spawns = world.getSpawns()'''))

pairs.append((r'''if (isNew) {
// Title -> opening card -> Hearthhold.
resetLevelFlags();
state.hub = true;
mode = 'intro';
resetInput();
ui.showHud(false);
hubUI.showIntro();
saveNow();
return;
}''', r'''if (isNew) {
// Title -> opening cutscene -> opening card -> Hearthhold.
resetLevelFlags();
state.hub = true;
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
mode = 'cutscene';
resetInput();
ui.showHud(false);
hubUI.hideIntro();
// The hero waits at the cliff edge of Hearthhold for the second cutscene shot.
player.resetForRun(state, HERO_SPOT.x, HERO_SPOT.z, Math.PI);
cutscene.start();
saveNow();
return;
}'''))

pairs.append((r'''/** The opening card closed: walk into Hearthhold. */''', r'''/** The opening cutscene ended: a tap skips straight to Hearthhold, the natural end shows the opening card. */
function afterCutscene(wasSkipped) {
if (mode !== 'cutscene') return;
camBeats.cancel();
resetInput();
if (wasSkipped) { enterHub(); return; }
state.hub = true;
mode = 'intro';
resetInput();
ui.showHud(false);
updateCamera(0.016, true);
hubUI.showIntro();
saveNow();
}

/** The opening card closed: walk into Hearthhold. */'''))

pairs.append((r'''function enterHub(opts = {}) {
if (charWindow.isOpen()) charWindow.close();
resetInput();''', r'''function enterHub(opts = {}) {
if (charWindow.isOpen()) charWindow.close();
cutscene.stop();
camBeats.cancel();
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
resetInput();'''))

pairs.append((r'''ui.showDeath(false);
ui.showVictory(false);
ui.showPause(false);
mode = 'playing';
resetInput();
player.resetForRun(state, state.position.x, state.position.z, Math.PI);
fx.clear();
fxCall('clear');
enterLevel({ silentBanner: true });
ui.showBanner(STORY.level1.kicker, world.getLevel().name);''', r'''ui.showDeath(false);
ui.showVictory(false);
ui.showPause(false);
mode = 'playing';
camBeats.cancel();
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
resetInput();
player.resetForRun(state, state.position.x, state.position.z, Math.PI);
fx.clear();
fxCall('clear');
enterLevel({ silentBanner: true });
const card = levelCard(world.getLevel().id);
ui.showBanner(STORY.level1.kicker, card.title, card.goal, card.story);'''))

pairs.append((r'''function showTitle() {
if (charWindow.isOpen()) charWindow.close();
mode = 'title';''', r'''function showTitle() {
if (charWindow.isOpen()) charWindow.close();
cutscene.stop();
camBeats.cancel();
tablets.close();
nearTablet = null;
document.body.classList.remove('tablet-near');
mode = 'title';'''))

pairs.append((r'''resetInput();
ui.showBanner(STORY.level1.kicker, world.getLevel().name);
updateCamera(0.016, true);''', r'''resetInput();
const card = levelCard(world.getLevel().id);
ui.showBanner(STORY.level1.kicker, card.title, card.goal, card.story);
updateCamera(0.016, true);'''))

pairs.append((r'''ui.showCleared(true, STORY.level1.clearedSummary + ` Level ${state.level} · ${state.gold} gold · ${state.bag.length} in your satchel`);''', r'''const clearedStory = levelStory(lid);
ui.showCleared(true, clearedStory.clearedSummary + ` Level ${state.level} · ${state.gold} gold · ${state.bag.length} in your satchel`, clearedStory.title);'''))

pairs.append((r'''if (mode === 'intro') { e.preventDefault(); hubUI.finishIntro(); return; }
if (mode === 'hub' && (code === 'KeyE' || code === 'Enter')) {''', r'''if (mode === 'intro') { e.preventDefault(); hubUI.finishIntro(); return; }
if (mode === 'cutscene') { e.preventDefault(); return; }
if (mode === 'tablet') {
if (code === 'KeyE' || code === 'Enter' || code === 'Escape' || code === 'KeyP' || code === 'Space') { e.preventDefault(); tablets.close(); }
return;
}
if (mode === 'playing' && (code === 'KeyE' || code === 'Enter') && !ui.isConfirmOpen() && !shell.anyOpen()) {
const tab = world.tabletNear(player.pos);
if (tab && STORY.tablets[tab.id]) { e.preventDefault(); camBeats.cancel(); tablets.open(STORY.tablets[tab.id]); return; }
}
if (mode === 'hub' && (code === 'KeyE' || code === 'Enter')) {'''))

pairs.append((r'''// Mouse click on the play field attacks. Touches use the on-screen buttons.
canvas.addEventListener('pointerdown', (e) => {''', r'''// Tap on the play field skips a running camera beat (the tap is used up by the skip).
canvas.addEventListener('pointerdown', (e) => {
if (mode === 'playing' && camBeats.active()) {
if (e.cancelable) e.preventDefault();
e.stopPropagation();
camBeats.skip();
}
}, true);

// Mouse click on the play field attacks. Touches use the on-screen buttons.
canvas.addEventListener('pointerdown', (e) => {'''))

pairs.append((r'''} else if (mode === 'paused' || mode === 'bag' || mode === 'victory' || mode === 'dead') {
saveNow();''', r'''} else if (mode === 'tablet') {
saveNow();
tablets.close();
openPause();
} else if (mode === 'paused' || mode === 'bag' || mode === 'victory' || mode === 'dead') {
saveNow();'''))

pairs.append((r'''// Minimap: mark the tiles the hero has walked.
world.notePlayer(player.pos.x, player.pos.z);''', r'''// Minimap: mark the tiles the hero has walked.
world.notePlayer(player.pos.x, player.pos.z);

// Lore tablet prompt when the hero stands near a tablet.
const tabNear = world.tabletNear(player.pos);
const tabId = tabNear ? tabNear.id : null;
if (tabId !== nearTablet) {
nearTablet = tabId;
const def = tabId && STORY.tablets[tabId];
tablets.setNear(def ? { id: tabId, title: def.title } : null);
document.body.classList.toggle('tablet-near', !!def);
}'''))

pairs.append((r'''if (!wardenRoared && bossForHud()) { wardenRoared = true; sfx('bossroar'); }''', r'''// First time the Warden wakes: the boss bar slides in and the camera pushes toward the Warden.
if (!wardenRoared && bossForHud()) {
wardenRoared = true;
sfx('bossroar');
ui.updateBoss(bossForHud());
ui.pulseBoss();
camBeats.trigger('warden');
}'''))

pairs.append((r'''if (world.checkBeacon(player.pos)) {
state.flags.beaconLit = true;
sfx('levelup');
addShake(0.22);
ui.toast(STORY.level1.beaconLitToast, { color: '#ffb15a', icon: 'spark' });''', r'''if (world.checkBeacon(player.pos)) {
state.flags.beaconLit = true;
sfx('levelup');
addShake(0.22);
ui.toast(STORY.level1.beaconLitToast, { color: '#ffb15a', icon: 'spark' });
// The camera turns to the flame for a short beat.
camBeats.trigger('beacon');'''))

pairs.append((r'''if (mode === 'title' || mode === 'intro') {
player.update(dt, idleInput, state, {});
updateCamera(dt, false);
} else if (mode === 'hub') {''', r'''if (mode === 'title' || mode === 'intro') {
player.update(dt, idleInput, state, {});
updateCamera(dt, false);
} else if (mode === 'cutscene') {
cutscene.update(dt);
} else if (mode === 'hub') {'''))

pairs.append((r'''openPause, closePause, openBag, closeBag, respawnAtGate,''', r'''openPause, closePause, openBag, closeBag, respawnAtGate,
cutsceneInfo: () => cutscene.info(),
beatInfo: () => camBeats.info(),
tabletInfo: () => ({ near: nearTablet, open: tablets.isOpen() }),'''))

new = old
for a, b in pairs:
    if a not in new:
        raise SystemExit('missing: ' + a[:70])
    new = new.replace(a, b, 1)
open('js/main.js', 'w').write(new)
subprocess.check_call(['git', 'config', 'user.email', 'actions@users.noreply.github.com'])
subprocess.check_call(['git', 'config', 'user.name', 'GitHub Actions'])
subprocess.check_call(['git', 'add', 'js/main.js'])
subprocess.check_call(['git', 'commit', '-m', 'Restore full main.js with cutscene, camera beats and lore tablet hooks'])
subprocess.check_call(['git', 'push'])
print('PATCHED', len(new))
