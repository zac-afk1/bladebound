// Bladebound active skill bar: one round button per unlocked active skill of the
// current class. It only draws and reports taps; Player owns cooldowns and casting.
// This module injects its own stylesheet (style id "skill-bar-css").

import { ABILITIES } from './class-abilities.js';

const CSS_ID = 'skill-bar-css';
const CSS_TEXT = `
.skill-bar{position:absolute;left:50%;bottom:calc(64px + var(--safe-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:10px;pointer-events:none}
.skill-bar.is-empty{display:none}
.skill-bar-btn{position:relative;pointer-events:auto;touch-action:manipulation;width:54px;height:54px;overflow:hidden;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#f3f6ff;background:radial-gradient(circle at 35% 28%,#c9a8ff,#6a5ac9 48%,#2b2768 100%);border:1.5px solid rgba(220,208,255,.7);box-shadow:0 7px 16px rgba(0,0,0,.45),0 0 0 4px rgba(150,130,255,.1),inset 0 2px 3px rgba(255,255,255,.32),inset 0 -5px 8px rgba(0,0,0,.35);-webkit-user-select:none;user-select:none;transition:transform .08s ease,filter .08s ease,opacity .15s ease}
.skill-bar-btn .sbb-icon{display:flex;align-items:center;justify-content:center;width:25px;height:25px;position:relative;z-index:1}
.skill-bar-btn .sbb-icon .icon{width:25px;height:25px;stroke-width:2.1}
.skill-bar-btn .sbb-cool{position:absolute;inset:0;border-radius:50%;pointer-events:none;background:conic-gradient(rgba(5,8,16,.74) var(--cool,0deg),transparent 0);transition:opacity .12s ease}
.skill-bar-btn .sbb-key{position:absolute;left:50%;bottom:4px;transform:translateX(-50%);z-index:1;font-size:9px;font-weight:800;letter-spacing:.02em;color:#fff3c8;text-shadow:0 1px 2px rgba(0,0,0,.85);line-height:1}
.skill-bar-btn .sbb-count{position:absolute;top:5px;right:6px;z-index:1;min-width:14px;font-size:11px;font-weight:900;color:#fff3c8;text-shadow:0 1px 2px rgba(0,0,0,.85)}
.skill-bar-btn .sbb-count:empty{display:none}
.skill-bar-btn.is-cooling{filter:saturate(.35) brightness(.8)}
.skill-bar-btn.is-cooling .sbb-icon{opacity:.5}
.skill-bar-btn.is-pressed{transform:scale(.92);filter:brightness(1.12)}
@media (max-width:820px),(pointer:coarse){
  .skill-bar{left:auto;right:calc(16px + var(--safe-right));bottom:calc(146px + var(--safe-bottom));transform:none;gap:8px}
  .skill-bar-btn{width:46px;height:46px}
  .skill-bar-btn .sbb-icon,.skill-bar-btn .sbb-icon .icon{width:21px;height:21px}
  .skill-bar-btn .sbb-count{top:4px;right:5px;font-size:10px}
}
@media (max-width:370px){
  .skill-bar{bottom:calc(132px + var(--safe-bottom));right:calc(12px + var(--safe-right));gap:7px}
  .skill-bar-btn{width:42px;height:42px}
  .skill-bar-btn .sbb-icon,.skill-bar-btn .sbb-icon .icon{width:19px;height:19px}
}
@media (max-height:560px) and (orientation:landscape){
  .skill-bar{left:auto;right:calc(16px + var(--safe-right));bottom:calc(106px + var(--safe-bottom));transform:none;gap:8px}
  .skill-bar-btn{width:54px;height:54px}
  .skill-bar-btn .sbb-icon,.skill-bar-btn .sbb-icon .icon{width:24px;height:24px}
}
/* Used by .hit-vignette.is-hit in css/style.css. */
@keyframes hitFlash{0%{opacity:.95}100%{opacity:0}}
`;

function injectCss() {
  try {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(CSS_ID)) return;
    const style = document.createElement('style');
    style.id = CSS_ID;
    style.textContent = CSS_TEXT;
    document.head.appendChild(style);
  } catch (error) { /* styles are optional for the module to run */ }
}

injectCss();

export function createSkillBar(options = {}) {
  const host = options.host || document.getElementById('hud') || document.body;
  const onCast = typeof options.onCast === 'function' ? options.onCast : null;

  const root = document.createElement('div');
  root.id = 'skill-bar';
  root.className = 'skill-bar is-empty';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Active skills');
  host.appendChild(root);

  const buttons = new Map();
  let signature = '';

  function build(ids) {
    root.replaceChildren();
    buttons.clear();
    ids.forEach((id, index) => {
      const ability = ABILITIES[id];
      if (!ability) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-bar-btn';
      btn.dataset.skillId = id;
      btn.setAttribute('aria-label', `${ability.name} (key ${index + 1})`);
      btn.innerHTML = `<span class="sbb-cool" aria-hidden="true"></span>` +
        `<span class="sbb-icon" aria-hidden="true">${ability.icon}</span>` +
        `<span class="sbb-key" aria-hidden="true">${index + 1}</span>` +
        `<span class="sbb-count" aria-hidden="true"></span>`;
      btn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        btn.classList.add('is-pressed');
        if (onCast) onCast(id);
      });
      const release = () => btn.classList.remove('is-pressed');
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn._key = '';
      root.appendChild(btn);
      buttons.set(id, btn);
    });
    root.classList.toggle('is-empty', buttons.size === 0);
  }

  /** Call each frame while playing. Cheap: DOM writes only on changes. */
  function update(player) {
    if (!player) return;
    const ids = typeof player.unlockedActives === 'function' ? player.unlockedActives() : [];
    const nextSig = ids.join(',');
    if (nextSig !== signature) {
      signature = nextSig;
      build(ids);
    }
    for (const [id, btn] of buttons) {
      const st = typeof player.getActiveState === 'function' ? player.getActiveState(id) : null;
      if (!st) continue;
      const cooling = st.cooldownLeft > 0;
      const key = `${st.cooldownLeft}:${st.frac.toFixed(2)}`;
      if (btn._key === key) continue;
      btn._key = key;
      btn.classList.toggle('is-cooling', cooling);
      btn.classList.toggle('is-ready', !cooling);
      btn.style.setProperty('--cool', `${(st.frac * 360).toFixed(1)}deg`);
      const count = btn.querySelector('.sbb-count');
      if (count) count.textContent = cooling ? String(st.cooldownLeft) : '';
    }
  }

  function destroy() {
    if (root.parentNode) root.parentNode.removeChild(root);
    buttons.clear();
  }

  return { el: root, update, destroy };
}

export default createSkillBar;
