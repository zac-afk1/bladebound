// Bladebound minimap: a small canvas drawn from the same tile map the dungeon is built from.
// It shows the tiles the hero has walked, the exit gate, the key, the beacon and the hero.

const FLOOR = 'rgba(156, 166, 192, 0.62)';
const FLOOR_EDGE = 'rgba(210, 220, 245, 0.28)';
const WALL_NEAR = 'rgba(92, 102, 128, 0.55)';
const PILLAR = '#6d7690';
const EXIT_DARK = '#5f7d94';
const EXIT_OPEN = '#8fe6ff';
const KEY = '#ffd35a';
const BEACON_DARK = '#8a6250';
const BEACON_LIT = '#ff9a3c';
const DOOR_SHUT = '#d7a84a';
const DOOR_OPEN = '#4b4636';
const WARDEN = '#ff5a6a';
const CHEST = '#c98b4a';
const HERO = '#ffffff';

function nearWalked(map, c, r) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= map.cols || nr >= map.rows) continue;
      if (map.walked[nr * map.cols + nc]) return true;
    }
  }
  return false;
}

function dot(ctx, x, y, r, fill, stroke) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function createMinimap(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  let cw = 0, ch = 0, dpr = 0;
  let lastKey = '';
  let lastDraw = -1;

  function fit() {
    const w = canvas.clientWidth || 96;
    const h = canvas.clientHeight || 78;
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (w !== cw || h !== ch || d !== dpr) {
      cw = w; ch = h; dpr = d;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
  }

  function draw(map, now) {
    fit();
    if (!cw || !ch) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const pad = 4;
    const s = Math.min((cw - pad * 2) / map.cols, (ch - pad * 2) / map.rows);
    const ox = (cw - s * map.cols) / 2;
    const oy = (ch - s * map.rows) / 2;
    const cx = (c) => ox + (c + 0.5) * s;
    const cy = (r) => oy + (r + 0.5) * s;

    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const tile = map.tiles[r][c];
        const walk = map.walked[r * map.cols + c];
        if (tile === '#') {
          if (nearWalked(map, c, r)) {
            ctx.fillStyle = WALL_NEAR;
            ctx.fillRect(ox + c * s, oy + r * s, s, s);
          }
          continue;
        }
        if (!walk) continue;
        ctx.fillStyle = tile === 'P' ? PILLAR : FLOOR;
        ctx.fillRect(ox + c * s + 0.3, oy + r * s + 0.3, s - 0.6, s - 0.6);
      }
    }
    ctx.strokeStyle = FLOOR_EDGE;
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, map.cols * s - 1, map.rows * s - 1);

    const pulse = 0.72 + 0.28 * Math.sin((now || 0) / 320);
    const size = Math.max(3, s * 0.62);
    if (map.exit) {
      const x = cx(map.exit.c), y = cy(map.exit.r);
      ctx.globalAlpha = map.exit.open ? 0.75 + 0.25 * pulse : 1;
      ctx.fillStyle = map.exit.open ? EXIT_OPEN : EXIT_DARK;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = 1;
    }
    if (map.door) {
      ctx.fillStyle = map.door.open ? DOOR_OPEN : DOOR_SHUT;
      ctx.fillRect(cx(map.door.c) - size / 2, cy(map.door.r) - size / 2, size, size);
    }
    const chests = Array.isArray(map.chests) ? map.chests : (map.chest ? [map.chest] : []);
    for (const ch of chests) {
      if (ch.opened) continue;
      if (map.walked[ch.r * map.cols + ch.c]) {
        ctx.fillStyle = CHEST;
        ctx.fillRect(cx(ch.c) - size / 3, cy(ch.r) - size / 3, (size * 2) / 3, (size * 2) / 3);
      }
    }
    if (map.key && map.key.active) {
      const x = cx(map.key.c), y = cy(map.key.r);
      ctx.globalAlpha = 0.7 + 0.3 * pulse;
      dot(ctx, x, y, Math.max(2.2, s * 0.42), KEY, 'rgba(60,36,0,0.9)');
      ctx.globalAlpha = 1;
    }
    if (map.beacon) {
      const x = cx(map.beacon.c), y = cy(map.beacon.r);
      ctx.globalAlpha = map.beacon.lit ? 0.75 + 0.25 * pulse : 1;
      dot(ctx, x, y, Math.max(2.4, s * 0.46), map.beacon.lit ? BEACON_LIT : BEACON_DARK, 'rgba(20,8,0,0.9)');
      ctx.globalAlpha = 1;
    }
    if (map.warden && map.warden.alive && (map.door ? map.door.open : true)) {
      const x = cx(map.warden.c), y = cy(map.warden.r);
      ctx.globalAlpha = 0.6 + 0.4 * pulse;
      dot(ctx, x, y, Math.max(2.0, s * 0.38), WARDEN, 'rgba(30,0,0,0.9)');
      ctx.globalAlpha = 1;
    }
    if (map.player) {
      const x = cx(map.player.c), y = cy(map.player.r);
      dot(ctx, x, y, Math.max(2.4, s * 0.46), HERO, 'rgba(8,10,18,0.95)');
    }
  }

  /** Call every frame with world.getMap(); redraws only when the map or hero tile changes. */
  function update(map, now = 0) {
    if (!ctx || !map) return;
    let walkedCount = 0;
    for (let i = 0; i < map.walked.length; i++) walkedCount += map.walked[i];
    const key = [
      walkedCount, map.player.c, map.player.r,
      map.key && map.key.active ? 1 : 0, map.beacon && map.beacon.lit ? 1 : 0,
      map.door && map.door.open ? 1 : 0, map.exit && map.exit.open ? 1 : 0,
      map.warden && map.warden.alive ? 1 : 0, cw, ch,
      Array.isArray(map.chests) ? map.chests.map((c) => (c.opened ? 1 : 0)).join('') : '',
      map.cols, map.rows,
    ].join('|');
    if (key === lastKey && now - lastDraw < 650) return;
    lastKey = key;
    lastDraw = now;
    draw(map, now);
  }

  return { update };
}

export default createMinimap;
