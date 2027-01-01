// Bladebound skill tree screen (piece 2 of 4).
// One widget: class tabs, header, three tier rows, node cards and a detail panel.
// It never changes the save. It asks skills.js what is allowed and reports every
// unlock or reset through onChange(newTreeState).
//
//   const tree = createSkillTree(mountEl, { classId, level, treeState, onChange });
//   tree.render({ classId, level, treeState });
//   tree.setClass('mage');
//   tree.setState({ ... });
//   tree.destroy();
//
// This module injects its own stylesheet (css/skill-tree.css).

import {
  CLASS_TREE_IDS,
  treeFor,
  nodeById,
  canUnlock,
  unlockNode,
  resetTree,
  sanitizeTree,
  totalPoints,
  availablePoints,
} from './skills.js';

const CSS_ID = 'skill-tree-css';
const CSS_HREF = './css/skill-tree.css';
const FALLBACK_CLASS = 'warrior';
const CLASS_NAMES = { warrior: 'Warrior', rogue: 'Rogue', mage: 'Mage', cleric: 'Cleric' };
const KIND_LABELS = { passive: 'Passive', active: 'Active', 'skill-upgrade': 'Skill Upgrade' };
const TIERS = [1, 2, 3];

const SVG_LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const SVG_STAR = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9L12 2.6Z"/></svg>';
const SVG_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>';

function injectCss() {
  try {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById(CSS_ID)) return;
    const link = document.createElement('link');
    link.id = CSS_ID;
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    document.head.appendChild(link);
  } catch (err) { /* the stylesheet is optional for the module to run */ }
}

injectCss();

// ------------------------------------------------------------ small helpers

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function safeFocus(node) {
  if (!node || typeof node.focus !== 'function') return;
  try { node.focus({ preventScroll: true }); } catch (err) { /* focus is optional */ }
}

function normClass(value) {
  const id = String(value == null ? '' : value).toLowerCase();
  return CLASS_TREE_IDS.includes(id) ? id : FALLBACK_CLASS;
}

function normLevel(value) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** Rank of one node in a state, clamped to 0..maxRank. Junk counts as 0. */
function rankOf(treeState, node) {
  if (!treeState || typeof treeState !== 'object') return 0;
  const raw = Number(treeState[node.id]);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(node.maxRank, Math.floor(raw));
}

/** Turn one effect number into a short readable token. Fractions under 1 become %. */
function formatNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  const rounded = Math.round(n * 1000) / 1000;
  if (rounded === 0) return '0';
  const sign = rounded > 0 ? '+' : '';
  if (Math.abs(rounded) < 1) return `${sign}${Math.round(rounded * 1000) / 10}%`;
  return `${sign}${rounded}`;
}

function prettyKey(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .trim();
}

/** Read a node's effect object generically. Shows the numbers for the rank the next Unlock gives. */
function effectInfo(node, rank) {
  const maxed = rank >= node.maxRank;
  const previewRank = maxed ? node.maxRank : rank + 1;
  const label = maxed ? 'At max rank:' : `At rank ${previewRank}:`;
  const parts = [];
  const eff = node.effect;
  if (eff && typeof eff === 'object') {
    for (const groupKey of Object.keys(eff)) {
      const group = eff[groupKey];
      if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
      for (const key of Object.keys(group)) {
        const raw = group[key];
        let text = null;
        if (Array.isArray(raw)) {
          const base = Number(raw[0]) || 0;
          const step = Number(raw[1]) || 0;
          text = formatNumber(base + step * (previewRank - 1));
        } else if (typeof raw === 'number') {
          text = formatNumber(raw);
        } else if (typeof raw === 'boolean') {
          text = raw ? 'yes' : 'no';
        } else if (typeof raw === 'string' && raw.trim()) {
          text = raw.trim();
        }
        if (text !== null) parts.push(`${prettyKey(key)} ${text}`);
      }
    }
  }
  return { label, text: parts.join(' \u00b7 ') };
}

// ------------------------------------------------------------ widget

/**
 * Mount the skill tree screen inside `mountEl`.
 * `mountEl` must have a size (the widget fills it).
 * options: { classId, level, treeState, onChange(newTreeState) }
 */
export function createSkillTree(mountEl, options = {}) {
  if (!mountEl || typeof mountEl.appendChild !== 'function') {
    throw new Error('createSkillTree: mountEl must be a DOM element');
  }
  const opts = options && typeof options === 'object' ? options : {};
  const onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
  const startLevel = normLevel(opts.level);

  const state = {
    classId: normClass(opts.classId),
    level: startLevel,
    treeState: sanitizeTree(opts.treeState, startLevel),
    selectedId: null,
    sheetOpen: false,
    confirmingReset: false,
  };
  let destroyed = false;

  const root = el('div', 'bst');
  root.dataset.class = state.classId;
  const frame = el('div', 'bst-frame');
  root.appendChild(frame);
  mountEl.appendChild(root);

  // ------------------------------------------------------------ state changes

  function notify(nextTreeState) {
    if (!onChange) return;
    try { onChange(nextTreeState); } catch (err) {
      console.error('[skill-tree] onChange handler failed:', err);
    }
  }

  function switchClass(nextClass) {
    const id = normClass(nextClass);
    if (id === state.classId) return;
    state.classId = id;
    state.selectedId = null;
    state.sheetOpen = false;
    state.confirmingReset = false;
    draw();
  }

  function selectNode(nodeId) {
    const tree = treeFor(state.classId);
    if (!tree.nodes.some((n) => n.id === nodeId)) return;
    state.selectedId = nodeId;
    state.sheetOpen = true;
    state.confirmingReset = false;
    draw({ focusKey: `node:${nodeId}` });
  }

  function closeSheet() {
    state.sheetOpen = false;
    state.confirmingReset = false;
    draw({ focusKey: state.selectedId ? `node:${state.selectedId}` : 'reset' });
  }

  function cancelReset() {
    state.confirmingReset = false;
    if (state.selectedId) {
      state.sheetOpen = true;
      draw({ focusKey: 'unlock' });
    } else {
      state.sheetOpen = false;
      draw({ focusKey: 'reset' });
    }
  }

  function doUnlock() {
    if (!state.selectedId) return;
    if (!canUnlock(state.treeState, state.selectedId, state.level)) return;
    const next = sanitizeTree(unlockNode(state.treeState, state.selectedId, state.level), state.level);
    state.treeState = next;
    state.confirmingReset = false;
    draw({ focusKey: 'unlock' });
    notify(next);
  }

  function doReset() {
    const next = sanitizeTree(resetTree(state.treeState), state.level);
    state.treeState = next;
    state.confirmingReset = false;
    state.sheetOpen = false;
    draw({ focusKey: state.selectedId ? `node:${state.selectedId}` : 'reset' });
    notify(next);
  }

  // ------------------------------------------------------------ builders

  function buildTabs() {
    const nav = el('nav', 'bst-tabs');
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', 'Class skill trees');
    for (const cid of CLASS_TREE_IDS) {
      const on = cid === state.classId;
      const btn = el('button', `bst-tab${on ? ' is-active' : ''}`, CLASS_NAMES[cid] || cid);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      btn.dataset.bstAction = 'tab';
      btn.dataset.bstClass = cid;
      btn.dataset.bstKey = `tab:${cid}`;
      nav.appendChild(btn);
    }
    return nav;
  }

  function buildHead(tree, available, total) {
    const head = el('header', 'bst-head');
    const main = el('div', 'bst-head-main');
    main.append(
      el('span', 'bst-kicker', 'Skill Tree'),
      el('h2', 'bst-title', tree.name),
      el('p', 'bst-blurb', tree.blurb),
    );
    const meta = el('div', 'bst-meta');
    meta.appendChild(el('span', 'bst-classname', CLASS_NAMES[state.classId] || state.classId));
    const points = el('span', 'bst-points');
    points.append('Points: ', el('b', '', String(available)), ` of ${total}`);
    meta.appendChild(points);
    const reset = el('button', `bst-btn bst-reset-btn${state.confirmingReset ? ' is-armed' : ''}`, 'Reset');
    reset.type = 'button';
    reset.dataset.bstAction = 'reset';
    reset.dataset.bstKey = 'reset';
    reset.setAttribute('aria-label', 'Reset this tree');
    meta.appendChild(reset);
    head.append(main, meta);
    return head;
  }

  function buildNode(node, ranks) {
    const rank = ranks[node.id] || 0;
    const locked = (node.requires || []).some((id) => (ranks[id] || 0) < 1);
    const unlocked = rank > 0;
    const maxed = rank >= node.maxRank;
    const selected = state.selectedId === node.id;

    const cls = ['bst-node', `kind-${node.kind}`];
    if (unlocked) cls.push('is-unlocked');
    if (locked) cls.push('is-locked');
    if (maxed) cls.push('is-maxed');
    if (selected) cls.push('is-selected');

    const btn = el('button', cls.join(' '));
    btn.type = 'button';
    btn.dataset.bstAction = 'node';
    btn.dataset.bstKey = `node:${node.id}`;
    btn.dataset.nodeId = node.id;
    btn.dataset.kind = node.kind;
    btn.dataset.tier = String(node.tier);
    btn.dataset.rank = String(rank);
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    btn.setAttribute('aria-label', `${node.name}, rank ${rank} of ${node.maxRank}${locked ? ', locked' : ''}${maxed ? ', max rank' : ''}`);

    const icon = el('span', 'bst-node-icon');
    icon.setAttribute('aria-hidden', 'true');
    if (typeof node.icon === 'string') icon.innerHTML = node.icon;
    btn.appendChild(icon);
    btn.appendChild(el('span', 'bst-node-name', node.name));

    const rankRow = el('span', 'bst-node-rank');
    const pips = el('span', 'bst-pips');
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < node.maxRank; i++) pips.appendChild(el('span', `bst-pip${i < rank ? ' is-on' : ''}`));
    rankRow.append(pips, el('span', 'bst-rank-text', `${rank}/${node.maxRank}`));
    btn.appendChild(rankRow);

    if (maxed) {
      const badge = el('span', 'bst-node-badge is-star');
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = SVG_STAR;
      btn.appendChild(badge);
    } else if (locked) {
      const badge = el('span', 'bst-node-badge is-lock');
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = SVG_LOCK;
      btn.appendChild(badge);
    }
    return btn;
  }

  function buildTree(tree, ranks) {
    const pane = el('div', 'bst-tree');
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-label', `${CLASS_NAMES[state.classId] || state.classId} skill tree`);
    for (const tier of TIERS) {
      const list = tree.nodes.filter((n) => n.tier === tier);
      if (!list.length) continue;
      const row = el('section', 'bst-tier');
      row.dataset.tier = String(tier);
      row.setAttribute('aria-label', `Tier ${tier}`);
      const label = el('div', 'bst-tier-label');
      label.setAttribute('aria-hidden', 'true');
      label.append(el('span', 'bst-tier-word', 'Tier'), el('span', 'bst-tier-num', String(tier)));
      const grid = el('div', 'bst-nodes');
      for (const node of list) grid.appendChild(buildNode(node, ranks));
      row.append(label, grid);
      pane.appendChild(row);
    }
    return pane;
  }

  function unlockReason(treeState, node, rank, available) {
    if (rank >= node.maxRank) return 'Max rank';
    const missing = [];
    for (const id of node.requires || []) {
      const reqNode = nodeById(id);
      if (!reqNode || rankOf(treeState, reqNode) < 1) missing.push(reqNode ? reqNode.name : String(id));
    }
    if (missing.length) return `Needs ${missing.join(' and ')}`;
    if (available < 1) return 'No points left';
    return 'Cannot unlock now';
  }

  function buildDetail(tree, treeState, available) {
    const detail = el('aside', 'bst-detail');
    detail.setAttribute('aria-label', 'Skill details');
    const bar = el('div', 'bst-detail-bar');
    bar.appendChild(el('span', 'bst-detail-kicker', 'Details'));
    const close = el('button', 'bst-close');
    close.type = 'button';
    close.dataset.bstAction = 'close';
    close.dataset.bstKey = 'close';
    close.setAttribute('aria-label', 'Close details');
    close.innerHTML = SVG_X;
    bar.appendChild(close);
    detail.appendChild(bar);

    if (state.confirmingReset) {
      const box = el('div', 'bst-confirm');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Reset this tree');
      box.appendChild(el('p', 'bst-confirm-text', 'Reset this tree? You get all points back'));
      const actions = el('div', 'bst-confirm-actions');
      const yes = el('button', 'bst-btn bst-btn-gold', 'Reset tree');
      yes.type = 'button';
      yes.dataset.bstAction = 'reset-confirm';
      yes.dataset.bstKey = 'reset-confirm';
      const no = el('button', 'bst-btn', 'Cancel');
      no.type = 'button';
      no.dataset.bstAction = 'reset-cancel';
      no.dataset.bstKey = 'reset-cancel';
      actions.append(yes, no);
      box.appendChild(actions);
      detail.appendChild(box);
      return detail;
    }

    const node = state.selectedId ? nodeById(state.selectedId) : null;
    const inTree = !!node && tree.nodes.some((n) => n.id === node.id);
    if (!inTree) {
      detail.appendChild(el('p', 'bst-empty', 'Pick a node to see its details.'));
      return detail;
    }

    const rank = rankOf(treeState, node);
    detail.classList.add(`kind-${node.kind}`);

    const head = el('div', 'bst-detail-head');
    const icon = el('span', 'bst-detail-icon');
    icon.setAttribute('aria-hidden', 'true');
    if (typeof node.icon === 'string') icon.innerHTML = node.icon;
    const heading = el('div', 'bst-detail-heading');
    heading.appendChild(el('h3', 'bst-detail-name', node.name));
    const tags = el('div', 'bst-detail-tags');
    tags.append(
      el('span', `bst-tag kind-${node.kind}`, KIND_LABELS[node.kind] || String(node.kind || 'Skill')),
      el('span', 'bst-tag', `Tier ${node.tier}`),
    );
    heading.appendChild(tags);
    head.append(icon, heading);
    detail.appendChild(head);

    detail.appendChild(el('p', 'bst-detail-desc', node.desc || ''));

    const eff = effectInfo(node, rank);
    const effLine = el('p', 'bst-detail-effect');
    effLine.appendChild(el('b', '', eff.label));
    if (eff.text) effLine.append(' ', eff.text);
    detail.appendChild(effLine);

    const rankRow = el('div', 'bst-detail-rank');
    rankRow.appendChild(el('span', 'bst-rank-label', 'Rank'));
    const pips = el('span', 'bst-pips');
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < node.maxRank; i++) pips.appendChild(el('span', `bst-pip${i < rank ? ' is-on' : ''}`));
    rankRow.append(pips, el('span', 'bst-rank-value', `${rank} / ${node.maxRank}`));
    detail.appendChild(rankRow);

    const ok = canUnlock(treeState, node.id, state.level);
    const reason = ok ? '' : unlockReason(treeState, node, rank, available);
    const action = el('div', 'bst-detail-action');
    const unlock = el('button', 'bst-btn bst-unlock', 'Unlock');
    unlock.type = 'button';
    unlock.dataset.bstAction = 'unlock';
    unlock.dataset.bstKey = 'unlock';
    if (!ok) unlock.disabled = true;
    const reasonEl = el('p', 'bst-reason', reason);
    reasonEl.setAttribute('aria-live', 'polite');
    action.append(unlock, reasonEl);
    detail.appendChild(action);
    return detail;
  }

  // ------------------------------------------------------------ painting

  function findByKey(key) {
    if (!key) return null;
    const list = root.querySelectorAll('[data-bst-key]');
    for (const node of list) if (node.getAttribute('data-bst-key') === key) return node;
    return null;
  }

  function focusAfter(key) {
    if (!key || destroyed) return;
    if (key.indexOf('tab:') === 0) key = `tab:${state.classId}`;
    let node = findByKey(key);
    if (node && (node.disabled || (node.closest('.bst-detail') && key === 'unlock' && !state.selectedId))) node = null;
    if (!node && key === 'unlock') {
      node = findByKey(state.selectedId ? `node:${state.selectedId}` : '');
    }
    if (!node && key === 'reset-confirm') {
      node = findByKey('reset') || findByKey(state.selectedId ? `node:${state.selectedId}` : '');
    }
    if (!node && (key === 'reset' || key === 'close' || key === 'reset-cancel')) {
      node = findByKey(state.selectedId ? `node:${state.selectedId}` : '') || findByKey('reset');
    }
    if (node) safeFocus(node);
  }

  function draw(drawOpts = {}) {
    if (destroyed) return;
    const active = document.activeElement;
    const hadKey = active && active !== root && root.contains(active) ? active.getAttribute('data-bst-key') : null;

    const tree = treeFor(state.classId);
    const available = availablePoints(state.treeState, state.level);
    const total = totalPoints(state.level);

    const ranks = {};
    for (const node of tree.nodes) ranks[node.id] = rankOf(state.treeState, node);

    root.dataset.class = state.classId;
    const sheet = state.sheetOpen && (state.confirmingReset || !!state.selectedId);
    root.classList.toggle('is-sheet-open', sheet);

    const body = el('div', 'bst-body');
    const scrim = el('div', 'bst-scrim');
    scrim.dataset.bstAction = 'close';
    scrim.setAttribute('aria-hidden', 'true');
    body.append(buildTree(tree, ranks), scrim, buildDetail(tree, state.treeState, available));

    frame.replaceChildren(buildTabs(), buildHead(tree, available, total), body);
    focusAfter(drawOpts.focusKey !== undefined ? drawOpts.focusKey : hadKey);
  }

  // ------------------------------------------------------------ events

  function onClick(event) {
    if (destroyed) return;
    const target = event.target && event.target.closest ? event.target.closest('[data-bst-action]') : null;
    if (!target || !root.contains(target)) return;
    const action = target.getAttribute('data-bst-action');
    if (action === 'tab') {
      switchClass(target.getAttribute('data-bst-class'));
    } else if (action === 'node') {
      selectNode(target.getAttribute('data-node-id'));
    } else if (action === 'unlock') {
      doUnlock();
    } else if (action === 'reset') {
      state.confirmingReset = true;
      state.sheetOpen = true;
      draw({ focusKey: 'reset-confirm' });
    } else if (action === 'reset-confirm') {
      doReset();
    } else if (action === 'reset-cancel') {
      cancelReset();
    } else if (action === 'close') {
      closeSheet();
    }
  }

  function onKeyDown(event) {
    if (destroyed || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      if (state.confirmingReset) {
        event.preventDefault();
        event.stopPropagation();
        cancelReset();
      } else if (state.sheetOpen) {
        event.preventDefault();
        event.stopPropagation();
        closeSheet();
      }
      return;
    }
    const tab = event.target && event.target.closest ? event.target.closest('.bst-tab') : null;
    if (!tab) return;
    const i = CLASS_TREE_IDS.indexOf(state.classId);
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (i + 1) % CLASS_TREE_IDS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (i - 1 + CLASS_TREE_IDS.length) % CLASS_TREE_IDS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = CLASS_TREE_IDS.length - 1;
    if (nextIdx < 0) return;
    event.preventDefault();
    switchClass(CLASS_TREE_IDS[nextIdx]);
  }

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);

  // ------------------------------------------------------------ public API

  function render(next) {
    if (destroyed) return;
    const input = next && typeof next === 'object' ? next : {};
    const classId = input.classId === undefined ? state.classId : normClass(input.classId);
    const level = input.level === undefined ? state.level : normLevel(input.level);
    const treeState = sanitizeTree(input.treeState === undefined ? state.treeState : input.treeState, level);

    if (classId !== state.classId) {
      state.selectedId = null;
      state.sheetOpen = false;
      state.confirmingReset = false;
    }
    state.classId = classId;
    state.level = level;
    state.treeState = treeState;

    if (state.selectedId) {
      const tree = treeFor(classId);
      if (!tree.nodes.some((n) => n.id === state.selectedId)) {
        state.selectedId = null;
        state.sheetOpen = false;
      }
    }
    draw();
  }

  function setClass(classId) {
    if (destroyed) return;
    switchClass(classId);
  }

  function setState(nextTreeState) {
    if (destroyed) return;
    state.treeState = sanitizeTree(nextTreeState, state.level);
    draw();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKeyDown);
    if (root.parentNode) root.parentNode.removeChild(root);
    frame.replaceChildren();
  }

  draw();

  return { el: root, render, setClass, setState, destroy };
}

export default createSkillTree;
