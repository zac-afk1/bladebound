// Hearthhold UI: the opening card, the hub prompt, and the panels for Mother Sael,
// the Ember Gate list, Dorn's forge stock and Pip's sell counter.

import { STORY } from './story.js';
import * as shop from './shop.js';
import { normalizeGear, statText, rarityMeta, slotDef } from './loot.js';

const H = STORY.hub;
const GATE = STORY.gate;

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}

function statsLine(gear) {
  const g = normalizeGear(gear);
  if (!g) return '';
  return g.stats.map((s) => statText(s.key, s.value)).join(' · ');
}

export function createHubUI(opts = {}) {
  const root = document.getElementById('game-root');
  const getState = opts.getState || (() => null);
  const onChange = opts.onChange || (() => {});
  const onEnterLevel = opts.onEnterLevel || (() => {});
  const onIntroDone = opts.onIntroDone || (() => {});

  // ------------------------------------------------------------ opening card
  const intro = h('section', 'screen hub-intro is-hidden');
  intro.id = 'intro-card';
  intro.setAttribute('aria-label', 'Opening');
  const inner = h('div', 'intro-inner');
  inner.appendChild(h('span', 'intro-kicker', STORY.opening.kicker));
  inner.appendChild(h('h2', 'intro-title', STORY.opening.title));
  const lines = h('div', 'intro-lines');
  for (const line of STORY.level1.story) lines.appendChild(h('p', 'intro-line', line));
  inner.appendChild(lines);
  const introBtn = h('button', 'btn btn-primary btn-big', STORY.opening.button);
  introBtn.id = 'btn-intro-go';
  introBtn.type = 'button';
  inner.appendChild(introBtn);
  inner.appendChild(h('p', 'intro-hint', STORY.opening.skip));
  intro.appendChild(inner);
  root.appendChild(intro);
  let introOpen = false;
  const finishIntro = () => {
    if (!introOpen) return;
    introOpen = false;
    intro.classList.add('is-hidden');
    onIntroDone();
  };
  intro.addEventListener('click', finishIntro);
  introBtn.addEventListener('click', (e) => { e.stopPropagation(); finishIntro(); });

  // ------------------------------------------------------------ hub top + talk button
  const hub = h('div', 'hub-ui is-hidden');
  hub.id = 'hub-ui';
  const top = h('div', 'hub-top');
  top.appendChild(h('span', 'hub-kicker', H.kicker));
  const goal = h('span', 'hub-goal', H.goalIdle);
  goal.id = 'hub-goal';
  top.appendChild(goal);
  hub.appendChild(top);
  const talk = h('button', 'hub-talk is-hidden');
  talk.id = 'hub-talk';
  talk.type = 'button';
  talk.appendChild(h('kbd', '', 'E'));
  const talkText = h('span', '', H.talk);
  talkText.id = 'hub-talk-text';
  talk.appendChild(talkText);
  hub.appendChild(talk);
  root.appendChild(hub);

  // ------------------------------------------------------------ panel
  const panel = h('div', 'hub-panel is-hidden');
  panel.id = 'hub-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'hub-panel-title');
  const scrim = h('div', 'hub-scrim');
  scrim.id = 'hub-scrim';
  const card = h('section', 'hub-card');
  const head = h('header', 'hub-card-head');
  const headLeft = h('div', 'hub-card-ident');
  const role = h('span', 'hub-panel-role');
  role.id = 'hub-panel-role';
  const title = h('h2', 'hub-panel-title');
  title.id = 'hub-panel-title';
  headLeft.appendChild(role);
  headLeft.appendChild(title);
  const headRight = h('div', 'hub-card-right');
  const goldChip = h('span', 'hub-gold');
  goldChip.id = 'hub-panel-gold';
  const closeBtn = h('button', 'icon-btn hub-close');
  closeBtn.id = 'hub-close';
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', H.close);
  closeBtn.appendChild(icon('close'));
  headRight.appendChild(goldChip);
  headRight.appendChild(closeBtn);
  head.appendChild(headLeft);
  head.appendChild(headRight);
  const body = h('div', 'hub-card-body');
  body.id = 'hub-panel-body';
  card.appendChild(head);
  card.appendChild(body);
  panel.appendChild(scrim);
  panel.appendChild(card);
  root.appendChild(panel);

  let current = null;
  let target = null;
  let pipTab = 'sell';
  let noteTimer = 0;
  let lastSaelKey = null;
  // Levels whose map is built and can be entered.
  const PLAYABLE = new Set(['ashen-gate', 'hall-of-bones']);
  // Levels the gate list shows as open (Sael's "next level is open" talk uses this too).
  // The Ossuary opens once the Hall of Bones is cleared; its hall is not built yet.
  const OPEN_LEVELS = new Set(['ashen-gate', 'hall-of-bones', 'ossuary']);

  function isOpen() { return current !== null; }

  function setTarget(next) {
    if (next === target) return;
    target = next;
    if (!next) { talk.classList.add('is-hidden'); return; }
    talkText.textContent = next.prompt || `${H.talk} ${next.name}`;
    if (!current) talk.classList.remove('is-hidden');
  }

  function setGoalText(text) { if (goal.textContent !== text) goal.textContent = text; }

  function hubGoal(state) {
    const cleared = (state && state.progress && state.progress.cleared) || [];
    if (cleared.includes('hall-of-bones')) return H.goalDone;
    if (cleared.includes('ashen-gate')) return H.goalNext;
    return STORY.level1.goal;
  }

  // The Ashen Gate is always open. The Hall of Bones opens when the Ashen Gate is cleared.
  // The Ossuary opens when the Hall of Bones is cleared.
  function isLevelOpen(key, cleared) {
    if (key === 'ashen-gate') return true;
    if (key === 'hall-of-bones') return cleared.includes('ashen-gate');
    if (key === 'ossuary') return cleared.includes('hall-of-bones');
    return false;
  }

  function refreshChrome() {
    const state = getState();
    if (state) goldChip.textContent = `${state.gold} ${H.goldLabel.toLowerCase()}`;
  }

  function setNote(text, ok) {
    const n = document.getElementById('hub-note');
    if (!n) return;
    n.textContent = text || '';
    n.classList.toggle('is-ok', !!ok);
    window.clearTimeout(noteTimer);
  }

  function panelHead(roleText, titleText) {
    role.textContent = roleText;
    title.textContent = titleText;
    refreshChrome();
  }

  function open(id) {
    current = id === 'board' ? 'gate' : id;
    pipTab = 'sell';
    panel.classList.remove('is-hidden');
    hub.classList.add('is-dim');
    render();
    talk.classList.add('is-hidden');
    try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* focus is optional */ }
  }

  function close() {
    if (!current) return;
    current = null;
    panel.classList.add('is-hidden');
    hub.classList.remove('is-dim');
    body.replaceChildren();
    if (target) talk.classList.remove('is-hidden');
  }

  talk.addEventListener('click', () => { if (target) open(target.id); });
  closeBtn.addEventListener('click', close);
  scrim.addEventListener('click', close);

  // ------------------------------------------------------------ panel bodies
  function render() {
    body.replaceChildren();
    if (current === 'sael') renderSael();
    else if (current === 'gate') renderGate();
    else if (current === 'dorn') renderDorn();
    else if (current === 'pip') renderPip();
    refreshChrome();
    body.scrollTop = 0;
  }

  // Pick Mother Sael's talk from save progress: fresh run, after a clear, next level open, or nothing new.
  function saelLines(state) {
    const p = (state && state.progress) || {};
    const cleared = Array.isArray(p.cleared) ? p.cleared : [];
    const current = p.current || 'ashen-gate';
    let key;
    if (!cleared.length) key = 'fresh';
    else if (OPEN_LEVELS.has(current)) key = 'next';
    else key = 'cleared';
    const changed = key !== lastSaelKey;
    lastSaelKey = key;
    if (!changed) return H.saelLinesIdle;
    if (key === 'fresh') return H.saelLinesFresh;
    if (key === 'next') return H.saelLinesNext;
    return H.saelLinesCleared;
  }

  function renderSael() {
    const state = getState();
    panelHead(H.saelRole, H.saelName);
    for (const line of saelLines(state)) body.appendChild(h('p', 'hub-line', line));
    const box = h('div', 'hub-goal-box');
    box.appendChild(h('span', 'hub-goal-label', 'Your goal'));
    box.appendChild(h('strong', 'hub-goal-text', hubGoal(state)));
    body.appendChild(box);
    const btn = h('button', 'btn btn-primary hub-wide-btn', H.gateButton);
    btn.id = 'hub-open-gate';
    btn.type = 'button';
    btn.addEventListener('click', () => { current = 'gate'; render(); });
    body.appendChild(btn);
  }

  function renderGate() {
    const state = getState();
    const cleared = (state && state.progress && state.progress.cleared) || [];
    panelHead(STORY.world, GATE.title);
    body.appendChild(h('p', 'hub-line', GATE.subtitle));
    const list = h('div', 'gate-list');
    for (const lv of GATE.levels) {
      const open = isLevelOpen(lv.key, cleared);
      const row = h('div', 'gate-row' + (open ? ' is-open' : ' is-locked'));
      const info = h('div', 'gate-info');
      const nameLine = h('div', 'gate-name-line');
      nameLine.appendChild(h('strong', 'gate-name', lv.name));
      if (open) {
        const isClear = cleared.includes(lv.key);
        nameLine.appendChild(h('span', 'gate-tag ' + (isClear ? 'is-clear' : 'is-open'), isClear ? H.clearedTag : H.openTag));
      }
      info.appendChild(nameLine);
      info.appendChild(h('span', 'gate-preview', lv.preview));
      row.appendChild(info);
      const btn = h('button', 'btn gate-btn ' + (open ? 'btn-primary' : 'btn-ghost'), open ? H.enter : H.locked);
      btn.type = 'button';
      btn.setAttribute('data-level', lv.key);
      if (open) {
        btn.id = 'gate-enter-' + lv.key;
        if (PLAYABLE.has(lv.key)) btn.addEventListener('click', () => onEnterLevel(lv.key));
        else btn.addEventListener('click', () => setNote(`${lv.name} is open, but the hall is not ready yet.`, false));
      } else {
        btn.addEventListener('click', () => {
          setNote(`${lv.name} ${H.lockedNote}`, false);
        });
      }
      row.appendChild(btn);
      list.appendChild(row);
    }
    body.appendChild(list);
    const note = h('p', 'hub-note');
    note.id = 'hub-note';
    note.setAttribute('aria-live', 'polite');
    body.appendChild(note);
  }

  function stockRow(entry, onBuy, opts = {}) {
    const meta = rarityMeta(entry.gear.rarity);
    const sd = slotDef(entry.gear.slot);
    const row = h('div', 'shop-row');
    const info = h('div', 'shop-info');
    const name = h('strong', 'shop-name', entry.gear.name);
    name.style.color = meta.color;
    info.appendChild(name);
    info.appendChild(h('span', 'shop-meta', `${sd.label} · ${meta.label}`));
    info.appendChild(h('span', 'shop-stat', statsLine(entry.gear)));
    row.appendChild(info);
    const buyBox = h('div', 'shop-buy');
    const price = h('span', 'shop-price');
    price.appendChild(icon('coin'));
    price.appendChild(h('span', '', String(entry.price)));
    buyBox.appendChild(price);
    const sold = shop.isSold(entry);
    const btn = h('button', 'btn btn-primary shop-btn', sold ? H.soldLabel : H.buy);
    if (sold) btn.classList.add('btn-ghost');
    btn.type = 'button';
    btn.addEventListener('click', () => { if (!shop.isSold(entry)) onBuy(); });
    buyBox.appendChild(btn);
    row.appendChild(buyBox);
    return row;
  }

  function renderDorn() {
    const state = getState();
    panelHead(H.dornRole, H.dornName);
    for (const line of H.dornLines) body.appendChild(h('p', 'hub-line', line));
    body.appendChild(h('p', 'hub-sub', `${H.goldLabel}: ${state.gold}. ${H.bagLabel}: ${state.bag.length}.`));
    const list = h('div', 'shop-list');
    for (const entry of shop.dornStock(state)) {
      list.appendChild(stockRow(entry, () => {
        const res = shop.buy(state, entry);
        if (res === 'ok') { onChange(); render(); setNote(`${entry.gear.name}: ${H.bought}`, true); }
        else if (res === 'sold') setNote(H.soldOut, false);
        else if (res === 'gold') setNote(H.notEnough, false);
        else setNote(H.bagFullMsg, false);
      }));
    }
    body.appendChild(list);
    const note = h('p', 'hub-note');
    note.id = 'hub-note';
    note.setAttribute('aria-live', 'polite');
    body.appendChild(note);
  }

  function renderPip() {
    const state = getState();
    panelHead(H.pipRole, H.pipName);
    for (const line of H.pipLines) body.appendChild(h('p', 'hub-line', line));
    const tabs = h('div', 'pip-tabs');
    for (const [id, label] of [['sell', H.sellTab], ['trinkets', H.trinketsTab]]) {
      const t = h('button', 'pip-tab' + (pipTab === id ? ' is-active' : ''), label);
      t.type = 'button';
      t.setAttribute('data-pip-tab', id);
      t.addEventListener('click', () => { pipTab = id; render(); });
      tabs.appendChild(t);
    }
    body.appendChild(tabs);
    const list = h('div', 'shop-list');
    if (pipTab === 'sell') {
      body.appendChild(h('p', 'hub-sub', `${H.goldLabel}: ${state.gold}. ${H.bagLabel}: ${state.bag.length}.`));
      if (!state.bag.length) {
        body.appendChild(h('p', 'hub-empty', H.bagEmpty));
      } else {
        state.bag.forEach((item, index) => {
          const g = normalizeGear(item) || item;
          const meta = rarityMeta(g.rarity);
          const sd = slotDef(g.slot);
          const row = h('div', 'shop-row');
          const info = h('div', 'shop-info');
          const name = h('strong', 'shop-name', g.name);
          name.style.color = meta.color;
          info.appendChild(name);
          info.appendChild(h('span', 'shop-meta', `${sd.label} · ${meta.label}`));
          info.appendChild(h('span', 'shop-stat', statsLine(g)));
          row.appendChild(info);
          const buyBox = h('div', 'shop-buy');
          const price = h('span', 'shop-price');
          price.appendChild(icon('coin'));
          price.appendChild(h('span', '', `+${shop.sellPrice(g)}`));
          buyBox.appendChild(price);
          const btn = h('button', 'btn btn-primary shop-btn', H.sell);
          btn.type = 'button';
          btn.setAttribute('data-sell-index', String(index));
          btn.addEventListener('click', () => {
            const got = shop.sell(state, index);
            if (got > 0) { onChange(); render(); setNote(`${g.name}: ${H.soldMsg} ${got} ${H.sellGold}.`, true); }
          });
          buyBox.appendChild(btn);
          row.appendChild(buyBox);
          list.appendChild(row);
        });
      }
    } else {
      for (const entry of shop.pipTrinkets(state)) {
        list.appendChild(stockRow(entry, () => {
          const res = shop.buy(state, entry);
          if (res === 'ok') { onChange(); render(); setNote(`${entry.gear.name}: ${H.bought}`, true); }
          else if (res === 'sold') setNote(H.soldOut, false);
          else if (res === 'gold') setNote(H.notEnough, false);
          else setNote(H.bagFullMsg, false);
        }));
      }
    }
    body.appendChild(list);
    const note = h('p', 'hub-note');
    note.id = 'hub-note';
    note.setAttribute('aria-live', 'polite');
    body.appendChild(note);
  }

  return {
    showIntro() { introOpen = true; intro.classList.remove('is-hidden'); },
    hideIntro() { introOpen = false; intro.classList.add('is-hidden'); },
    isIntroOpen() { return introOpen; },
    finishIntro,
    setHubVisible(v) {
      hub.classList.toggle('is-hidden', !v);
      // Each visit to Hearthhold starts Sael's talk fresh, so a repeat talk gets the "nothing new" lines.
      if (v) lastSaelKey = null;
      if (!v) { panel.classList.add('is-hidden'); current = null; talk.classList.add('is-hidden'); }
    },
    setTarget,
    setGoalText,
    hubGoal,
    open,
    close,
    isOpen,
    refreshChrome,
    refresh() { if (current) render(); },
  };
}
