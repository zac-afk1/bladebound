// Bladebound gear UI (js/gear-ui.js).
// Adds the cached real-model thumbnails (js/gear-models.js getGearThumb) to the
// existing bag, hero, compare, detail, desktop panel and run stats markup without
// changing the UI modules' logic. Patches the prototype methods once, fails softly.

import { UI } from './ui.js';
import { Shell } from './shell.js';
import { getGearThumb } from './gear-models.js';

function itemKey(item) {
  return item ? `${item.slot}|${item.rarity}|${item.name}|${item.id || ''}` : '';
}

/** Fill one icon/thumb span with the cached model picture for the item. */
function paint(span, item) {
  if (!span) return span;
  const key = itemKey(item);
  if (!key) {
    if (span.dataset.thumbKey) {
      span.dataset.thumbKey = '';
      span.classList.remove('has-thumb');
      span.replaceChildren();
    }
    return span;
  }
  if (span.dataset.thumbKey === key && span.querySelector('img')) return span;
  span.dataset.thumbKey = key;
  const apply = (url) => {
    if (span.dataset.thumbKey !== key) return;
    if (!url) { span.classList.remove('has-thumb'); return; }
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.src = url;
    span.replaceChildren(img);
    span.classList.add('has-thumb');
  };
  try {
    const ready = getGearThumb(item, null, apply);
    if (ready) apply(ready);
  } catch (e) { /* keep the code icon */ }
  return span;
}

function paintIcon(icon, item) {
  if (!icon || !item) return;
  // A slot icon has a code SVG child; swap to the thumb class only once a picture is ready.
  const key = itemKey(item);
  icon.dataset.gearKey = key;
  const apply = (url) => {
    if (icon.dataset.gearKey !== key || !url) return;
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.src = url;
    icon.replaceChildren(img);
    icon.classList.add('has-thumb');
  };
  try {
    const ready = getGearThumb(item, null, apply);
    if (ready) apply(ready);
  } catch (e) { /* keep the code icon */ }
}

// ---------------------------------------------------------------- bag / hero UI

try {
  const origTile = UI.prototype._slotTile;
  UI.prototype._slotTile = function slotTileWithModel(slot, item, source) {
    const tile = origTile.call(this, slot, item, source);
    try {
      if (tile && item) paintIcon(tile.querySelector('.inv-slot-icon'), item);
    } catch (e) { /* ignore */ }
    return tile;
  };

  const origList = UI.prototype._renderList;
  UI.prototype._renderList = function renderListWithModels() {
    const out = origList.call(this);
    try {
      const state = this._state;
      const items = (state && state.bag) || [];
      const list = this.els && this.els.bagList;
      if (list && items.length) {
        const rows = Array.from(list.children).filter((c) => c.classList && c.classList.contains('bag-row'));
        rows.forEach((row, i) => {
          const gear = items[i];
          if (!row || !gear) return;
          paintIcon(row.querySelector('.inv-slot-icon'), gear);
          const chip = row.querySelector('.cmp');
          if (chip) {
            let th = chip.querySelector('.cmp-thumb');
            if (!th) {
              th = document.createElement('span');
              th.className = 'cmp-thumb';
              chip.insertBefore(th, chip.firstChild);
            }
            paint(th, gear);
          }
        });
      }
    } catch (e) { /* ignore */ }
    return out;
  };

  const origDetail = UI.prototype._renderDetail;
  UI.prototype._renderDetail = function renderDetailWithModels() {
    const out = origDetail.call(this);
    try {
      const d = this._detail;
      const box = this.els && this.els.itemDetail;
      if (d && d.item && box && !box.hidden) {
        paintIcon(box.querySelector('.detail-head .inv-slot-icon'), d.item);
      }
    } catch (e) { /* ignore */ }
    return out;
  };
} catch (err) {
  console.warn('[gear] bag thumbnails skipped:', err && err.message ? err.message : err);
}

// ---------------------------------------------------------------- shell panel / run stats

try {
  function panelThumb(parent, before, cls, id) {
    let th = id ? parent.querySelector(`[data-gear-thumb="${id}"]`) : null;
    if (!th) {
      th = document.createElement('span');
      th.className = cls;
      if (id) th.dataset.gearThumb = id;
      parent.insertBefore(th, before);
    }
    return th;
  }

  function syncPanelGear(shell, state) {
    if (!state || !shell.panelRefs) return;
    const eq = state.equipped || {};
    const run = state.run || {};
    const bestItem = run.bestItem || null;
    const sig = [itemKey(bestItem), itemKey(eq.weapon), itemKey(eq.armour), itemKey(eq.helm), itemKey(eq.ring)].join('#');
    if (shell._gearPanelKey === sig) return;
    shell._gearPanelKey = sig;

    // Best item: put the thumb and the value side by side in .panel-best-row.
    const best = shell.panelRefs.best;
    if (best && best.parentNode) {
      let row = best.parentNode.querySelector('.panel-best-row');
      if (!row) {
        row = document.createElement('div');
        row.className = 'panel-best-row';
        best.parentNode.insertBefore(row, best);
        row.appendChild(best);
      }
      const th = panelThumb(row, row.firstChild, 'panel-thumb', 'best');
      paint(th, bestItem);
    }

    // Worn slots: thumb + label stay together on the left, value on the right.
    for (const slot of ['weapon', 'armour', 'helm', 'ring']) {
      const strong = shell.panelRefs[slot];
      if (!strong || !strong.parentNode) continue;
      const row = strong.parentNode;
      let name = row.querySelector('.panel-gear-name');
      if (!name) {
        const label = row.querySelector('span');
        name = document.createElement('span');
        name.className = 'panel-gear-name';
        if (label) {
          row.insertBefore(name, label);
          name.appendChild(label);
        } else {
          row.insertBefore(name, strong);
        }
      }
      const th = panelThumb(name, name.firstChild, 'panel-thumb', slot);
      paint(th, eq[slot] || null);
    }
  }

  const origPanel = Shell.prototype._syncPanel;
  Shell.prototype._syncPanel = function syncPanelWithModels(state, cls) {
    const out = origPanel.call(this, state, cls);
    try { syncPanelGear(this, state); } catch (e) { /* ignore */ }
    return out;
  };

  const origStats = Shell.prototype.showRunStats;
  Shell.prototype.showRunStats = function showRunStatsWithModels(kind, state) {
    const out = origStats.call(this, kind, state);
    try {
      const block = this._statBlocks && this._statBlocks[kind];
      const best = block && block.best;
      if (best && best.parentNode && state) {
        const row = best.parentNode;
        let wrap = row.querySelector('.stat-best-wrap');
        if (!wrap) {
          wrap = document.createElement('span');
          wrap.className = 'stat-best-wrap';
          row.insertBefore(wrap, best);
          wrap.appendChild(best);
        }
        let th = wrap.querySelector('.stat-thumb');
        if (!th) {
          th = document.createElement('span');
          th.className = 'stat-thumb';
          wrap.insertBefore(th, best);
        }
        paint(th, (state.run && state.run.bestItem) || null);
      }
    } catch (e) { /* ignore */ }
    return out;
  };
} catch (err) {
  console.warn('[gear] panel thumbnails skipped:', err && err.message ? err.message : err);
}
