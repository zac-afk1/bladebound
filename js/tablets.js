// Bladebound lore tablets: a small "Read" prompt and a reading panel.
// Reuses the hub card styles from css/hub.css. Placement styles are in css/scenes.css.
// Text comes from STORY.tablets in js/story.js.

export function createTablets({ onOpen, onClose } = {}) {
  const root = document.getElementById('game-root') || document.body;

  const prompt = document.createElement('button');
  prompt.id = 'tablet-prompt';
  prompt.type = 'button';
  prompt.className = 'tablet-prompt is-hidden';
  prompt.innerHTML = '<kbd>E</kbd><span id="tablet-prompt-text">Read tablet</span>';

  const panel = document.createElement('div');
  panel.id = 'tablet-panel';
  panel.className = 'hub-panel tablet-panel is-hidden';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'tablet-title');
  panel.innerHTML = `
    <div class="hub-scrim" data-tablet-close></div>
    <section class="hub-card tablet-card">
      <header class="hub-card-head">
        <div class="hub-card-ident">
          <span class="hub-panel-role">Lore tablet</span>
          <h2 class="hub-panel-title" id="tablet-title"></h2>
        </div>
        <div class="hub-card-right">
          <button type="button" class="icon-btn hub-close" id="tablet-close" aria-label="Close">
            <svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg>
          </button>
        </div>
      </header>
      <div class="hub-card-body" id="tablet-body"></div>
    </section>`;

  root.appendChild(prompt);
  root.appendChild(panel);

  const titleEl = panel.querySelector('#tablet-title');
  const bodyEl = panel.querySelector('#tablet-body');
  const closeBtn = panel.querySelector('#tablet-close');
  let open = false;
  let near = null;
  // Id of a tablet whose prompt was put away when its panel closed. The prompt stays
  // hidden while the hero still stands by that tablet, and comes back after leaving it.
  let dismissed = null;

  function openTablet(def) {
    if (!def || open) return;
    open = true;
    titleEl.textContent = def.title || 'Lore tablet';
    bodyEl.replaceChildren();
    for (const line of def.lines || []) {
      const p = document.createElement('p');
      p.className = 'hub-line';
      p.textContent = line;
      bodyEl.appendChild(p);
    }
    const hint = document.createElement('p');
    hint.className = 'tablet-hint';
    hint.textContent = 'Tap the close button, or press E or Esc.';
    bodyEl.appendChild(hint);
    panel.classList.remove('is-hidden');
    prompt.classList.add('is-hidden');
    if (onOpen) onOpen(def);
    try { closeBtn.focus({ preventScroll: true }); } catch (err) { /* focus is optional */ }
  }

  function close() {
    if (!open) return;
    open = false;
    panel.classList.add('is-hidden');
    // Put the prompt away: it must not stay on screen after the panel closes.
    dismissed = near && near.id ? near.id : null;
    prompt.classList.add('is-hidden');
    if (onClose) onClose();
  }

  /** Show or hide the prompt for the tablet the hero stands near. */
  function setNear(def) {
    near = def || null;
    if (open) return;
    const id = near && near.id ? near.id : null;
    // Leaving every tablet, or standing by a different one, clears the put-away state.
    if (!id || (dismissed && id !== dismissed)) dismissed = null;
    const show = !!near && !(id && id === dismissed);
    prompt.classList.toggle('is-hidden', !show);
    if (show) {
      const text = document.getElementById('tablet-prompt-text');
      if (text) text.textContent = near.title ? `Read: ${near.title}` : 'Read tablet';
    }
  }

  prompt.addEventListener('click', (e) => {
    e.preventDefault();
    if (near && !open) openTablet(near);
  });
  closeBtn.addEventListener('click', close);
  panel.querySelectorAll('[data-tablet-close]').forEach((node) => node.addEventListener('click', close));

  return { open: openTablet, close, setNear, isOpen: () => open, hasNear: () => !!near };
}
