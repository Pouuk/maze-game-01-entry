// Frostvale Maze — all drawing: board, fog, HUD, minimap, overlays.
// One file, one job: turn a world state into one readable 1280x800 frame.

import { PALETTE, TOOL_INFO } from './config.js';
import { cellKey, isDeadEnd } from './maze.js';
import { isVisible } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const HUD_H = 56;
const PANEL_X = 1040;
const PANEL_W = 224;
const BOARD_LEFT = 16;
const BOARD_RIGHT = 1024;
const BOARD_TOP = 72;
const BOARD_BOTTOM = 784;

export function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function boardGeometry(world) {
  const size = world.layout.size;
  const cell = Math.floor(Math.min((BOARD_RIGHT - BOARD_LEFT) / size, (BOARD_BOTTOM - BOARD_TOP) / size));
  const boardW = cell * size;
  const boardH = cell * size;
  const ox = BOARD_LEFT + Math.floor((BOARD_RIGHT - BOARD_LEFT - boardW) / 2);
  const oy = BOARD_TOP + Math.floor((BOARD_BOTTOM - BOARD_TOP - boardH) / 2);
  return { cell, ox, oy };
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

function drawHeart(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-8, -3, -4, -9, 0, -4);
  ctx.bezierCurveTo(4, -9, 8, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawKeyGlyph(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, s / 8);
  ctx.beginPath();
  ctx.arc(cx - s / 4, cy, s / 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + s / 2, cy);
  ctx.moveTo(cx + s / 3, cy);
  ctx.lineTo(cx + s / 3, cy + s / 4);
  ctx.moveTo(cx + s / 2, cy);
  ctx.lineTo(cx + s / 2, cy + s / 4);
  ctx.stroke();
  ctx.restore();
}

function drawDiamond(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s / 2);
  ctx.lineTo(cx + s / 2, cy);
  ctx.lineTo(cx, cy + s / 2);
  ctx.lineTo(cx - s / 2, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpikes(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = -1; i <= 1; i += 1) {
    const x = cx + i * (s / 3);
    ctx.beginPath();
    ctx.moveTo(x - s / 6, cy + s / 4);
    ctx.lineTo(x, cy - s / 3);
    ctx.lineTo(x + s / 6, cy + s / 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPortalPad(ctx, cx, cy, s, color, time) {
  const pulse = 1 + 0.12 * Math.sin(time / 300);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, s / 10);
  ctx.beginPath();
  ctx.arc(cx, cy, (s / 2.4) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, s / 5, time / 500, time / 500 + Math.PI * 1.4);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(cx, cy, s / 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, world, phase) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, HUD_H - 2, VIEW_W, 2);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LEVEL ${world.levelIndex + 1} / 5`, 24, HUD_H / 2 + 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = world.timeLeft <= 30 && phase === 'playing' ? '#f87171' : PALETTE.hudText;
  ctx.fillText(`TIME ${formatTime(world.timeLeft)}`, 480, HUD_H / 2 + 1);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`SCORE ${world.score.toLocaleString('en-US')}`, 720, HUD_H / 2 + 1);
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('HEARTS', 1130, HUD_H / 2 + 1);
  for (let i = 0; i < 5; i += 1) {
    const cx = 1152 + i * 24;
    drawHeart(ctx, cx, HUD_H / 2 + 1, 22, i < world.player.hearts ? '#f43f5e' : '#334155');
  }
}

function drawBoard(ctx, world, time) {
  const { cell, ox, oy } = boardGeometry(world);
  const size = world.layout.size;
  const grid = world.layout.grid;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      const visible = isVisible(world, x, y);
      const seen = world.explored.has(cellKey(x, y));
      if (grid[y][x] === 1) {
        if (!visible && !seen) {
          ctx.fillStyle = PALETTE.floorDark;
          ctx.fillRect(px, py, cell, cell);
          continue;
        }
        ctx.fillStyle = visible ? PALETTE.wall : PALETTE.wallDark;
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        if (visible) {
          ctx.fillStyle = PALETTE.wallTop;
          ctx.fillRect(px + 1, py + 1, cell - 2, Math.max(2, cell / 8));
          ctx.fillStyle = PALETTE.wallSide;
          ctx.fillRect(px + 1, py + cell - Math.max(2, cell / 8) - 1, cell - 2, Math.max(2, cell / 8));
        }
        continue;
      }
      ctx.fillStyle = visible ? PALETTE.floorLit : seen ? PALETTE.floorSeen : PALETTE.floorDark;
      ctx.fillRect(px, py, cell, cell);
      if (visible) {
        ctx.strokeStyle = PALETTE.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      }
    }
  }
  // Start marker.
  const sx = ox + world.layout.start.x * cell + cell / 2;
  const sy = oy + world.layout.start.y * cell + cell / 2;
  if (isVisible(world, world.layout.start.x, world.layout.start.y)) {
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, cell * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = `bold ${Math.max(9, Math.floor(cell / 4.5))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Dark outline so the label stays readable over the player token
    // standing on the start cell.
    ctx.lineWidth = Math.max(2, cell / 14);
    ctx.strokeStyle = '#0a1626';
    ctx.strokeText('START', sx, sy + cell * 0.38);
    ctx.fillText('START', sx, sy + cell * 0.38);
  }
  // Locked doors sit on the edge between two cells.
  for (const door of world.layout.doors) {
    if (door.open) continue;
    const aVisible = isVisible(world, door.x1, door.y1);
    const bVisible = isVisible(world, door.x2, door.y2);
    if (!aVisible && !bVisible) continue;
    const mx = ox + ((door.x1 + door.x2 + 1) / 2) * cell;
    const my = oy + ((door.y1 + door.y2 + 1) / 2) * cell;
    const vertical = door.x1 !== door.x2;
    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = PALETTE.door;
    if (vertical) {
      roundRect(ctx, -cell / 10, -cell / 2 + 2, cell / 5, cell - 4, cell / 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.doorEdge;
      ctx.fillRect(-cell / 10, -cell / 2 + 2, cell / 5, Math.max(2, cell / 10));
    } else {
      roundRect(ctx, -cell / 2 + 2, -cell / 10, cell - 4, cell / 5, cell / 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.doorEdge;
      ctx.fillRect(-cell / 2 + 2, -cell / 10, cell - 4, Math.max(2, cell / 10));
    }
    ctx.restore();
  }
  // Keys, shards, traps, portals: only where the player can see them.
  for (const k of world.layout.keys) {
    if (!isVisible(world, k.x, k.y)) continue;
    drawKeyGlyph(ctx, ox + k.x * cell + cell / 2, oy + k.y * cell + cell / 2, cell * 0.62, PALETTE.key);
  }
  for (const s of world.layout.shards) {
    if (!isVisible(world, s.x, s.y)) continue;
    drawDiamond(ctx, ox + s.x * cell + cell / 2, oy + s.y * cell + cell / 2, cell * 0.5, PALETTE.shard);
  }
  for (const t of world.layout.traps) {
    if (!isVisible(world, t.x, t.y)) continue;
    const spent = world.triggeredTraps.has(cellKey(t.x, t.y));
    drawSpikes(ctx, ox + t.x * cell + cell / 2, oy + t.y * cell + cell / 2, cell * 0.62, spent ? '#475569' : PALETTE.trap);
  }
  for (const p of world.layout.portals) {
    if (!isVisible(world, p.x, p.y)) continue;
    drawPortalPad(ctx, ox + p.x * cell + cell / 2, oy + p.y * cell + cell / 2, cell * 0.72, PALETTE.portal[p.pair % 3], time);
  }
  // Exit portal: drawn whenever its cell has been explored, so the way
  // out stays findable. Always drawn in shot mode (fog is off there).
  const ex = world.layout.exit;
  if (world.explored.has(cellKey(ex.x, ex.y))) {
    const cx = ox + ex.x * cell + cell / 2;
    const cy = oy + ex.y * cell + cell / 2;
    const pulse = 1 + 0.1 * Math.sin(time / 280);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(cx, cy, (cell * 0.48) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = PALETTE.exit;
    ctx.lineWidth = Math.max(2, cell / 12);
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.32 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.exitCore;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.16 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.exit;
    ctx.font = `bold ${Math.max(10, Math.floor(cell / 4))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Dark outline so the label stays readable where it meets the ring.
    ctx.lineWidth = Math.max(2, cell / 14);
    ctx.strokeStyle = '#0a1626';
    ctx.strokeText('EXIT', cx, cy + cell * 0.44);
    ctx.fillText('EXIT', cx, cy + cell * 0.44);
    ctx.restore();
  }
  // Frost wisps warn of dead ends the player has not entered yet.
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (grid[y][x] !== 0) continue;
      if (!isVisible(world, x, y)) continue;
      if (world.visitedDeadEnds.has(cellKey(x, y))) continue;
      if (!isDeadEnd(grid, size, x, y)) continue;
      if (x === world.player.x && y === world.player.y) continue;
      const cx = ox + x * cell + cell / 2;
      const cy = oy + y * cell + cell / 2;
      ctx.save();
      ctx.globalAlpha = 0.65 + 0.2 * Math.sin(time / 400 + x + y);
      ctx.fillStyle = PALETTE.wisp;
      ctx.beginPath();
      ctx.arc(cx, cy - cell * 0.08, cell * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy + cell * 0.14, cell * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Player.
  const player = world.player;
  const pcx = ox + player.rx * cell + cell / 2;
  const pcy = oy + player.ry * cell + cell / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(pcx, pcy + cell * 0.3, cell * 0.26, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.strokeStyle = PALETTE.playerEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pcx, pcy, cell * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.arc(pcx - cell * 0.1, pcy - cell * 0.06, cell * 0.05, 0, Math.PI * 2);
  ctx.arc(pcx + cell * 0.1, pcy - cell * 0.06, cell * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Compass needle: a gold arrow from the player toward the exit.
  if (world.now < world.compassUntil && world.status === 'playing') {
    const angle = Math.atan2(ex.y - player.y, ex.x - player.x);
    const ax = pcx + Math.cos(angle) * cell * 0.62;
    const ay = pcy + Math.sin(angle) * cell * 0.62;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.moveTo(cell * 0.3, 0);
    ctx.lineTo(-cell * 0.14, -cell * 0.12);
    ctx.lineTo(-cell * 0.14, cell * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Floaters.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const f of world.floaters) {
    const fx = ox + f.x * cell + cell / 2;
    const fy = oy + f.y * cell + cell / 2 - (f.t / 1400) * 26;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1400);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, world) {
  const size = world.layout.size;
  const mapSize = 200;
  const mx = PANEL_X + 12;
  const my = 108;
  const cell = mapSize / size;
  ctx.fillStyle = PALETTE.floorDark;
  ctx.fillRect(mx, my, mapSize, mapSize);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const seen = world.explored.has(cellKey(x, y));
      if (world.layout.grid[y][x] === 1) {
        if (!seen) continue;
        ctx.fillStyle = PALETTE.wallDark;
      } else {
        ctx.fillStyle = isVisible(world, x, y) ? PALETTE.floorLit : seen ? PALETTE.floorSeen : PALETTE.floorDark;
      }
      ctx.fillRect(mx + x * cell, my + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + 0.5, my + 0.5, mapSize - 1, mapSize - 1);
  const ex = world.layout.exit;
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.arc(mx + (ex.x + 0.5) * cell, my + (ex.y + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.layout.portals) {
    ctx.fillStyle = PALETTE.portal[p.pair % 3];
    ctx.beginPath();
    ctx.arc(mx + (p.x + 0.5) * cell, my + (p.y + 0.5) * cell, Math.max(2, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  const player = world.player;
  ctx.fillStyle = PALETTE.player;
  ctx.strokeStyle = PALETTE.playerEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(mx + (player.rx + 0.5) * cell, my + (player.ry + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSidePanel(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL_X, BOARD_TOP, PANEL_W, BOARD_BOTTOM - BOARD_TOP);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(PANEL_X, BOARD_TOP, 2, BOARD_BOTTOM - BOARD_TOP);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MAP', PANEL_X + 12, 96);
  drawMinimap(ctx, world);
  let y = 348;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('TOOLS', PANEL_X + 12, y);
  y += 26;
  ctx.font = '15px system-ui, sans-serif';
  const rows = [
    { label: 'Pickaxe', count: world.player.inv.pickaxe, color: PALETTE.pickaxe, key: 'B' },
    { label: 'Crystal Key', count: world.player.inv.keys, color: PALETTE.key, key: 'auto' },
    { label: 'Prism', count: world.player.inv.prisms, color: PALETTE.prism, key: 'L' },
    { label: 'Compass', count: world.player.inv.compasses, color: PALETTE.compass, key: 'C' },
  ];
  for (const row of rows) {
    ctx.fillStyle = row.color;
    ctx.fillRect(PANEL_X + 12, y - 11, 12, 12);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`${row.label}`, PANEL_X + 32, y);
    ctx.textAlign = 'right';
    ctx.fillText(`x${row.count}  [${row.key}]`, PANEL_X + PANEL_W - 12, y);
    ctx.textAlign = 'left';
    y += 24;
  }
  y += 10;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('GOAL', PANEL_X + 12, y);
  y += 24;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px system-ui, sans-serif';
  const goalLines = [
    'Reach the gold portal.',
    'Spikes cost 1 heart and 5s.',
    'Dead ends cost 3s — watch',
    'for the violet wisps.',
    'Portals jump across the maze.',
  ];
  for (const line of goalLines) {
    ctx.fillText(line, PANEL_X + 12, y);
    y += 20;
  }
  y += 12;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LEVEL', PANEL_X + 12, y);
  y += 24;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Traps ${world.layout.traps.length}  ·  Doors ${world.layout.doors.length}`, PANEL_X + 12, y);
  y += 20;
  ctx.fillText(`Portals ${world.layout.portals.length / 2}  ·  Shards ${world.layout.shards.length}`, PANEL_X + 12, y);
  y += 34;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrows / click', PANEL_X + 12, y);
  y += 18;
  ctx.fillText('P pause  ·  M mute', PANEL_X + 12, y);
}

function drawOverlayPanel(ctx, lines, time) {
  const width = 580;
  const lineH = 30;
  const titleH = 58;
  const height = titleH + lines.length * lineH + 46;
  const x = (VIEW_W - width) / 2;
  const y = 300 - height / 2;
  ctx.fillStyle = 'rgba(5, 11, 20, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.fillStyle = 'rgba(10, 22, 40, 0.94)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, width, height, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  return { x, y, width, height };
}

function drawOverlay(ctx, world, phase) {
  let title = '';
  let titleColor = PALETTE.title;
  let lines = [];
  if (phase === 'title') {
    title = 'FROSTVALE MAZE';
    lines = [
      { text: 'An ice-crystal maze. Find the gold portal.', color: PALETTE.hudDim, size: 18 },
      { text: 'Move: WASD, arrow keys, or click a lit tile.', color: PALETTE.hudText, size: 16 },
      { text: 'B pickaxe breaks a wall  ·  L prism widens the light', color: PALETTE.hudText, size: 16 },
      { text: 'C compass points to the exit  ·  P pause  ·  M mute', color: PALETTE.hudText, size: 16 },
      { text: 'Portals jump across the maze. Spikes and dead ends cost you.', color: PALETTE.hudText, size: 16 },
      { text: 'Press ENTER to start', color: PALETTE.accent, size: 18 },
    ];
  } else if (phase === 'paused') {
    title = 'PAUSED';
    lines = [{ text: 'Press P to resume', color: PALETTE.accent, size: 18 }];
  } else if (phase === 'clear') {
    title = `LEVEL ${world.levelIndex + 1} CLEAR!`;
    titleColor = PALETTE.exit;
    const bonus = world.clearBonus || { timeBonus: 0, heartBonus: 0, total: world.score };
    lines = [
      { text: `Time bonus  +${bonus.timeBonus}`, color: PALETTE.hudText, size: 18 },
      { text: `Hearts bonus  +${bonus.heartBonus}`, color: PALETTE.hudText, size: 18 },
      { text: `Total score  ${bonus.total.toLocaleString('en-US')}`, color: PALETTE.accent, size: 20 },
      {
        text: world.levelIndex + 1 >= 5 ? 'Press ENTER to play again' : 'Press ENTER for the next level',
        color: PALETTE.accent,
        size: 18,
      },
    ];
  } else if (phase === 'failed') {
    title = 'LEVEL FAILED';
    titleColor = '#f87171';
    lines = [
      { text: world.failReason === 'time' ? 'Time ran out!' : 'Out of hearts!', color: PALETTE.hudText, size: 18 },
      { text: 'Press R to retry this level', color: PALETTE.accent, size: 18 },
    ];
  } else if (phase === 'won') {
    title = 'YOU WIN!';
    titleColor = PALETTE.exit;
    lines = [
      { text: `Final score  ${world.score.toLocaleString('en-US')}`, color: PALETTE.accent, size: 20 },
      { text: 'You escaped all five frost mazes.', color: PALETTE.hudText, size: 18 },
      { text: 'Press ENTER to play again', color: PALETTE.accent, size: 18 },
    ];
  } else {
    return;
  }
  const panel = drawOverlayPanel(ctx, lines, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = titleColor;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, panel.y + 34);
  let y = panel.y + 34 + 34;
  for (const line of lines) {
    ctx.fillStyle = line.color;
    ctx.font = `${line.size === 20 ? 'bold' : ''} ${line.size}px system-ui, sans-serif`;
    ctx.fillText(line.text, VIEW_W / 2, y);
    y += 30;
  }
}

export function drawGame(ctx, app) {
  const { world, phase, time } = app;
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHud(ctx, world, phase);
  drawBoard(ctx, world, time);
  drawSidePanel(ctx, world);
  if (phase !== 'playing') drawOverlay(ctx, world, phase);
}
