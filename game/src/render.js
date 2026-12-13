// Thornwood Garden — canvas drawing: hedges, paths, HUD, minimap, fog, panels.
// One file, one job: everything the eye sees, nothing the game does.

import { VIEW_W, VIEW_H, BOARD, PANEL, PALETTE, GAME_NAME, GAME_TAGLINE } from './config.js';
import { isFloorCell, doorAt, keyAt, trapAt, shardAt, portalAt, isDeadEnd } from './maze.js';
import { wardenCells } from './world.js';
import { lightRadius } from './tools.js';

// The board's tile size and origin for a level, centred in the board area.
export function boardGeometry(level) {
  const size = level.size;
  const tile = Math.min(54, Math.max(18, Math.floor(Math.min(BOARD.w / size, BOARD.h / size))));
  const w = tile * size;
  const h = tile * size;
  return { tile, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

// A stable speck of variation per tile, so renders are identical every run.
function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ (x * y * 974634);
  h = (h ^ (h >> 13)) >>> 0;
  return h / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, s, filled) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s, y + s * 0.1, x - s * 0.5, y - s * 0.7, x, y - s * 0.1);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.7, x + s, y + s * 0.1, x, y + s * 0.9);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#c0392b';
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(247, 241, 227, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function cellCenter(geom, cx, cy) {
  return { x: geom.x + (cx + 0.5) * geom.tile, y: geom.y + (cy + 0.5) * geom.tile };
}

function drawFloor(ctx, geom, level) {
  for (let y = 0; y < level.size; y++) {
    for (let x = 0; x < level.size; x++) {
      if (!isFloorCell(level, x, y)) continue;
      const px = geom.x + x * geom.tile;
      const py = geom.y + y * geom.tile;
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px, py, geom.tile, geom.tile);
      const h = tileHash(x, y);
      ctx.fillStyle = 'rgba(120, 100, 60, 0.10)';
      ctx.beginPath();
      ctx.arc(px + geom.tile * (0.2 + h * 0.6), py + geom.tile * (0.25 + ((h * 7) % 1) * 0.5), Math.max(1.5, geom.tile * 0.04), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.floorLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, geom.tile - 1, geom.tile - 1);
    }
  }
}

function drawHedges(ctx, geom, level) {
  for (let y = 0; y < level.size; y++) {
    for (let x = 0; x < level.size; x++) {
      if (isFloorCell(level, x, y)) continue;
      const px = geom.x + x * geom.tile;
      const py = geom.y + y * geom.tile;
      const t = geom.tile;
      ctx.fillStyle = PALETTE.hedgeDark;
      ctx.fillRect(px, py, t, t);
      roundRect(ctx, px + 1.5, py + 1.5, t - 3, t - 3, Math.max(4, t * 0.18));
      ctx.fillStyle = PALETTE.hedge;
      ctx.fill();
      ctx.fillStyle = PALETTE.hedgeTop;
      roundRect(ctx, px + 1.5, py + 1.5, t - 3, Math.max(4, t * 0.3), Math.max(4, t * 0.18));
      ctx.fill();
      const h = tileHash(x, y);
      ctx.fillStyle = PALETTE.hedgeLeaf;
      for (let i = 0; i < 3; i++) {
        const lx = px + t * (0.2 + ((h * (i + 3) * 0.37) % 0.6));
        const ly = py + t * (0.25 + ((h * (i + 5) * 0.53) % 0.55));
        ctx.beginPath();
        ctx.arc(lx, ly, Math.max(1.5, t * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawDoor(ctx, geom, door) {
  const t = geom.tile;
  const px = geom.x + door.x * t;
  const py = geom.y + door.y * t;
  if (door.open) {
    ctx.fillStyle = PALETTE.doorDark;
    ctx.fillRect(px + t * 0.15, py + t * 0.1, t * 0.7, t * 0.8);
    return;
  }
  ctx.fillStyle = PALETTE.doorDark;
  roundRect(ctx, px + t * 0.08, py + t * 0.05, t * 0.84, t * 0.9, t * 0.08);
  ctx.fill();
  ctx.fillStyle = PALETTE.doorWood;
  roundRect(ctx, px + t * 0.14, py + t * 0.1, t * 0.72, t * 0.8, t * 0.06);
  ctx.fill();
  ctx.strokeStyle = PALETTE.doorDark;
  ctx.lineWidth = Math.max(1, t * 0.04);
  ctx.beginPath();
  ctx.moveTo(px + t * 0.5, py + t * 0.1);
  ctx.lineTo(px + t * 0.5, py + t * 0.9);
  ctx.stroke();
  ctx.fillStyle = PALETTE.keyGold;
  ctx.beginPath();
  ctx.arc(px + t * 0.62, py + t * 0.5, Math.max(2, t * 0.07), 0, Math.PI * 2);
  ctx.fill();
}

function drawExit(ctx, geom, level) {
  const t = geom.tile;
  const c = cellCenter(geom, level.exit.x, level.exit.y);
  const glow = ctx.createRadialGradient(c.x, c.y, t * 0.1, c.x, c.y, t * 1.1);
  glow.addColorStop(0, 'rgba(255, 224, 138, 0.85)');
  glow.addColorStop(1, 'rgba(255, 224, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - t * 1.1, c.y - t * 1.1, t * 2.2, t * 2.2);
  ctx.fillStyle = PALETTE.exitDark;
  roundRect(ctx, c.x - t * 0.42, c.y - t * 0.42, t * 0.84, t * 0.84, t * 0.12);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitGold;
  roundRect(ctx, c.x - t * 0.36, c.y - t * 0.36, t * 0.72, t * 0.72, t * 0.1);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exitDark;
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  ctx.beginPath();
  ctx.moveTo(c.x - t * 0.36, c.y);
  ctx.lineTo(c.x + t * 0.36, c.y);
  ctx.moveTo(c.x, c.y - t * 0.36);
  ctx.lineTo(c.x, c.y + t * 0.36);
  ctx.stroke();
  // The label sits clear above the gate, dark-outlined so it reads at a glance.
  ctx.font = `bold ${Math.max(13, Math.round(t * 0.42))}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20, 30, 16, 0.85)';
  ctx.strokeText('EXIT', c.x, c.y - t * 0.5);
  ctx.fillStyle = '#fff8e0';
  ctx.fillText('EXIT', c.x, c.y - t * 0.5);
}

function drawShard(ctx, geom, shard) {
  const t = geom.tile;
  const c = cellCenter(geom, shard.x, shard.y);
  ctx.fillStyle = PALETTE.blossom;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(c.x + Math.cos(a) * t * 0.2, c.y + Math.sin(a) * t * 0.2, Math.max(2, t * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.blossomCore;
  ctx.beginPath();
  ctx.arc(c.x, c.y, Math.max(2, t * 0.11), 0, Math.PI * 2);
  ctx.fill();
}

function drawTrap(ctx, geom, trap) {
  const t = geom.tile;
  const c = cellCenter(geom, trap.x, trap.y);
  ctx.fillStyle = PALETTE.thorn;
  ctx.beginPath();
  ctx.arc(c.x, c.y, t * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.thornSpike;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(c.x + Math.cos(a) * t * 0.42, c.y + Math.sin(a) * t * 0.42);
    ctx.lineTo(c.x + Math.cos(a + 0.5) * t * 0.12, c.y + Math.sin(a + 0.5) * t * 0.12);
    ctx.lineTo(c.x + Math.cos(a - 0.5) * t * 0.12, c.y + Math.sin(a - 0.5) * t * 0.12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPortal(ctx, geom, pad) {
  const t = geom.tile;
  const c = cellCenter(geom, pad.x, pad.y);
  ctx.strokeStyle = PALETTE.portalRing;
  ctx.lineWidth = Math.max(2, t * 0.08);
  ctx.beginPath();
  ctx.arc(c.x, c.y, t * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.portalCap;
  ctx.beginPath();
  ctx.arc(c.x, c.y - t * 0.08, t * 0.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.portalDot;
  ctx.beginPath();
  ctx.arc(c.x - t * 0.07, c.y - t * 0.14, Math.max(1.5, t * 0.035), 0, Math.PI * 2);
  ctx.arc(c.x + t * 0.08, c.y - t * 0.1, Math.max(1.5, t * 0.035), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.arc(c.x, c.y + t * 0.12, Math.max(1.5, t * 0.05), 0, Math.PI * 2);
  ctx.fill();
}

function drawKey(ctx, geom, key) {
  const t = geom.tile;
  const c = cellCenter(geom, key.x, key.y);
  ctx.strokeStyle = PALETTE.keyGold;
  ctx.lineWidth = Math.max(2, t * 0.08);
  ctx.beginPath();
  ctx.arc(c.x - t * 0.08, c.y, t * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x + t * 0.06, c.y);
  ctx.lineTo(c.x + t * 0.3, c.y);
  ctx.moveTo(c.x + t * 0.2, c.y);
  ctx.lineTo(c.x + t * 0.2, c.y + t * 0.12);
  ctx.moveTo(c.x + t * 0.3, c.y);
  ctx.lineTo(c.x + t * 0.3, c.y + t * 0.12);
  ctx.stroke();
}

function drawWarden(ctx, geom, cell, timeMs) {
  const t = geom.tile;
  const c = cellCenter(geom, cell.x, cell.y);
  const bob = Math.sin(timeMs / 240) * Math.max(1, t * 0.03);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + t * 0.3, t * 0.26, t * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wardenBody;
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob, t * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wardenMoss;
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob - t * 0.16, t * 0.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wardenEye;
  ctx.beginPath();
  ctx.arc(c.x - t * 0.1, c.y + bob - t * 0.03, Math.max(1.5, t * 0.05), 0, Math.PI * 2);
  ctx.arc(c.x + t * 0.1, c.y + bob - t * 0.03, Math.max(1.5, t * 0.05), 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, geom, world) {
  const player = world.player;
  if (world.timeMs < player.invulnerableUntil && Math.floor(world.timeMs / 150) % 2 === 0) return;
  const t = geom.tile;
  const cx = geom.x + (player.px + 0.5) * t;
  const cy = geom.y + (player.py + 0.5) * t;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + t * 0.3, t * 0.24, t * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerBody;
  ctx.beginPath();
  ctx.arc(cx, cy, t * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerHat;
  ctx.beginPath();
  ctx.ellipse(cx, cy - t * 0.08, t * 0.34, t * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - t * 0.1, t * 0.18, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b2416';
  ctx.beginPath();
  ctx.arc(cx - t * 0.09, cy + t * 0.02, Math.max(1.5, t * 0.035), 0, Math.PI * 2);
  ctx.arc(cx + t * 0.09, cy + t * 0.02, Math.max(1.5, t * 0.035), 0, Math.PI * 2);
  ctx.fill();
}

function drawCompassArrow(ctx, geom, world) {
  const player = world.player;
  if (world.timeMs >= player.compassUntil) return;
  const t = geom.tile;
  const from = { x: geom.x + (player.px + 0.5) * t, y: geom.y + (player.py + 0.5) * t };
  const to = cellCenter(geom, world.level.exit.x, world.level.exit.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const len = t * 0.9;
  const tip = { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len };
  ctx.strokeStyle = PALETTE.exitGold;
  ctx.fillStyle = PALETTE.exitGold;
  ctx.lineWidth = Math.max(3, t * 0.1);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(tip.x - Math.cos(angle - 0.45) * t * 0.28, tip.y - Math.sin(angle - 0.45) * t * 0.28);
  ctx.lineTo(tip.x - Math.cos(angle + 0.45) * t * 0.28, tip.y - Math.sin(angle + 0.45) * t * 0.28);
  ctx.closePath();
  ctx.fill();
}

function drawFloats(ctx, geom, world) {
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of world.floats) {
    const age = 1 - (f.until - world.timeMs) / 1400;
    const c = cellCenter(geom, f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20, 30, 16, 0.85)';
    ctx.strokeText(f.text, c.x, c.y - geom.tile * (0.4 + age * 0.5));
    ctx.fillStyle = '#fff8e0';
    ctx.fillText(f.text, c.x, c.y - geom.tile * (0.4 + age * 0.5));
  }
  ctx.globalAlpha = 1;
}

let fogCanvas = null;

function drawFog(ctx, geom, world) {
  if (!fogCanvas) {
    fogCanvas = document.createElement('canvas');
    fogCanvas.width = VIEW_W;
    fogCanvas.height = VIEW_H;
  }
  const fctx = fogCanvas.getContext('2d');
  fctx.clearRect(0, 0, VIEW_W, VIEW_H);
  fctx.fillStyle = PALETTE.fog;
  fctx.fillRect(geom.x, geom.y, geom.w, geom.h);
  const t = geom.tile;
  const cx = geom.x + (world.player.px + 0.5) * t;
  const cy = geom.y + (world.player.py + 0.5) * t;
  const radius = lightRadius(world) * t;
  const hole = fctx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius);
  hole.addColorStop(0, 'rgba(0, 0, 0, 1)');
  hole.addColorStop(0.75, 'rgba(0, 0, 0, 0.95)');
  hole.addColorStop(1, 'rgba(0, 0, 0, 0)');
  fctx.globalCompositeOperation = 'destination-out';
  fctx.fillStyle = hole;
  fctx.beginPath();
  fctx.arc(cx, cy, radius, 0, Math.PI * 2);
  fctx.fill();
  fctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(fogCanvas, 0, 0);
}

function drawBoard(ctx, world, fogOn) {
  const geom = boardGeometry(world.level);
  ctx.fillStyle = '#e4d7b8';
  ctx.fillRect(geom.x - 6, geom.y - 6, geom.w + 12, geom.h + 12);
  drawFloor(ctx, geom, world.level);
  drawHedges(ctx, geom, world.level);
  for (const door of world.level.doors) drawDoor(ctx, geom, door);
  drawExit(ctx, geom, world.level);
  for (const shard of world.level.shards) if (!shard.taken) drawShard(ctx, geom, shard);
  for (const trap of world.level.traps) if (!trap.spent) drawTrap(ctx, geom, trap);
  for (const pad of world.level.portals) drawPortal(ctx, geom, pad);
  for (const key of world.level.keys) if (!key.taken) drawKey(ctx, geom, key);
  for (const k of world.wisps) {
    const wx = k % 1000;
    const wy = Math.floor(k / 1000);
    const c = cellCenter(geom, wx, wy);
    ctx.fillStyle = 'rgba(150, 110, 220, 0.9)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(3, geom.tile * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const cell of wardenCells(world)) drawWarden(ctx, geom, cell, world.timeMs);
  drawPlayer(ctx, geom, world);
  drawCompassArrow(ctx, geom, world);
  drawFloats(ctx, geom, world);
  // The START label sits below the entrance tile, clear of the gardener,
  // and it is drawn before the fog so the dark never lets it leak through.
  const sc = cellCenter(geom, world.level.start.x, world.level.start.y);
  ctx.font = `bold ${Math.max(12, Math.round(geom.tile * 0.36))}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20, 30, 16, 0.85)';
  ctx.strokeText('START', sc.x, sc.y + geom.tile * 0.42);
  ctx.fillStyle = '#fff8e0';
  ctx.fillText('START', sc.x, sc.y + geom.tile * 0.42);
  if (fogOn) drawFog(ctx, geom, world);
}

function drawHud(ctx, game) {
  const world = game.world;
  const player = world.player;
  ctx.fillStyle = PALETTE.hudBar;
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = PALETTE.hudText;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(`LEVEL ${world.levelIndex + 1} / 5`, 24, 33);
  const seconds = Math.max(0, Math.ceil(world.timeLeft));
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  ctx.fillStyle = seconds <= 30 ? '#ff8a7a' : PALETTE.hudText;
  ctx.fillText(`TIME ${mm}:${ss}`, 220, 33);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`SCORE ${world.score}`, 420, 33);
  let hx = 640;
  for (let i = 0; i < player.maxHearts; i++) {
    drawHeart(ctx, hx, 32, 11, i < player.hearts);
    hx += 30;
  }
  ctx.textAlign = 'right';
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillText(`Pickaxe x${player.pickaxes}   Prism x${player.prisms}   Compass x${player.compasses}`, 1256, 33);
  if (world.timeMs < player.prismUntil) {
    ctx.fillStyle = '#bfe8ff';
    ctx.textAlign = 'left';
    ctx.fillText('Prism burning', 880, 33);
  }
}

function drawMinimap(ctx, world) {
  const mm = PANEL.minimap;
  const size = world.level.size;
  const cell = mm.size / size;
  ctx.fillStyle = '#12291a';
  ctx.fillRect(mm.x - 4, mm.y - 4, mm.size + 8, mm.size + 8);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!world.seen.has(y * 1000 + x)) continue;
      ctx.fillStyle = isFloorCell(world.level, x, y) ? PALETTE.floorA : PALETTE.hedge;
      ctx.fillRect(mm.x + x * cell, mm.y + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  const ex = mm.x + (world.level.exit.x + 0.5) * cell;
  const ey = mm.y + (world.level.exit.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.exitGold;
  ctx.fillRect(ex - 4, ey - 4, 8, 8);
  for (const pad of world.level.portals) {
    if (!world.seen.has(pad.y * 1000 + pad.x)) continue;
    ctx.fillStyle = PALETTE.portalRing;
    ctx.fillRect(mm.x + pad.x * cell + 1, mm.y + pad.y * cell + 1, cell - 2, cell - 2);
  }
  for (const c of wardenCells(world)) {
    ctx.fillStyle = PALETTE.wardenBody;
    ctx.beginPath();
    ctx.arc(mm.x + (c.x + 0.5) * cell, mm.y + (c.y + 0.5) * cell, Math.max(2, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  const px = mm.x + (world.player.px + 0.5) * cell;
  const py = mm.y + (world.player.py + 0.5) * cell;
  ctx.fillStyle = PALETTE.playerBody;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3, cell * 0.6), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff8e0';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.textDark;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MAP — fills as you explore', mm.x, mm.y + mm.size + 22);
}

function drawPanel(ctx, game) {
  const world = game.world;
  const player = world.player;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(PANEL.x + 1, PANEL.y + 1, PANEL.w - 2, PANEL.h - 2);
  drawMinimap(ctx, world);
  const chips = PANEL.chips;
  const labels = [
    { name: 'PICKAXE', key: 'B', count: player.pickaxes, hint: 'Blast a hedge' },
    { name: 'PRISM', key: 'L', count: player.prisms, hint: 'Wide light 20s' },
    { name: 'COMPASS', key: 'C', count: player.compasses, hint: 'Point at the gate 12s' },
  ];
  labels.forEach((chip, i) => {
    const y = chips.y + i * (chips.h + chips.gap);
    ctx.fillStyle = chip.count > 0 ? '#fffdf4' : '#e8dfc8';
    roundRect(ctx, chips.x, y, chips.w, chips.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.textDark;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${chip.name}  [${chip.key}]`, chips.x + 12, y + chips.h / 2 - 6);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(chip.hint, chips.x + 12, y + chips.h / 2 + 11);
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillStyle = chip.count > 0 ? PALETTE.textDark : PALETTE.danger;
    ctx.textAlign = 'right';
    ctx.fillText(`x${chip.count}`, chips.x + chips.w - 12, y + chips.h / 2);
  });
  const lx = PANEL.legend.x;
  let ly = PANEL.legend.y;
  ctx.fillStyle = PALETTE.textDark;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('IN THE GARDEN', lx, ly);
  ly += 24;
  ctx.font = '14px Georgia, serif';
  const legend = [
    ['#d4a017', 'Golden gate — the way out'],
    ['#e87ea1', 'Blossom — +50 points, +3s'],
    ['#7a2e3a', 'Thorns — -1 heart, -5s'],
    ['#e07b39', 'Mushroom ring — teleport'],
    ['#8a8f98', 'Stone warden — do not touch'],
    ['#7a5230', 'Locked door — needs a key'],
  ];
  for (const [color, text] of legend) {
    ctx.fillStyle = color;
    ctx.fillRect(lx, ly - 11, 12, 12);
    ctx.fillStyle = PALETTE.textMuted;
    ctx.fillText(text, lx + 20, ly);
    ly += 22;
  }
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD / arrows to walk — click a lit', lx, ly + 6);
  ctx.fillText('tile to walk there. P pause, M mute.', lx, ly + 24);
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(18, 41, 26, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent || '#f7f1e3';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(title, VIEW_W / 2, 300);
  ctx.fillStyle = '#f7f1e3';
  ctx.font = '22px Georgia, serif';
  let y = 380;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 36;
  }
}

export function chipRects() {
  const chips = PANEL.chips;
  return [0, 1, 2].map((i) => ({
    x: chips.x,
    y: chips.y + i * (chips.h + chips.gap),
    w: chips.w,
    h: chips.h,
    index: i,
  }));
}

// The whole frame: page, board, panel, HUD, and the screen for the mode.
export function renderGame(ctx, game) {
  const world = game.world;
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const fogOn = game.mode === 'play' && !game.shotMode;
  drawBoard(ctx, world, fogOn);
  drawPanel(ctx, game);
  drawHud(ctx, game);
  if (game.mode === 'title') {
    drawOverlay(ctx, GAME_NAME, [
      GAME_TAGLINE,
      'Five hedges to cross. One golden gate out.',
      'Thorns sting, dead ends steal seconds, and stone wardens patrol.',
      '',
      'WASD or arrows to walk — click a lit tile to walk there.',
      'B pickaxe   L prism   C compass   P pause   M mute',
      '',
      'PRESS ENTER OR CLICK TO START',
    ]);
  } else if (game.mode === 'pause') {
    drawOverlay(ctx, 'PAUSED', ['The garden waits.', '', 'Press P or Esc to keep walking.']);
  } else if (game.mode === 'clear') {
    const bonus = world.clearBonus || { time: 0, hearts: 0, total: world.score };
    drawOverlay(
      ctx,
      world.levelIndex >= 4 ? 'YOU ESCAPED!' : 'LEVEL CLEAR!',
      [
        `Time bonus  +${bonus.time}`,
        `Heart bonus  +${bonus.hearts}`,
        `Score  ${bonus.total}`,
        '',
        world.levelIndex >= 4 ? 'The garden is behind you. Press ENTER to play again.' : 'Press ENTER for the next hedge.',
      ],
      '#ffe08a',
    );
  } else if (game.mode === 'over') {
    drawOverlay(ctx, 'THE GARDEN KEEPS YOU', [`Score  ${world.score}`, '', 'Press ENTER to try this hedge again.']);
  }
}
