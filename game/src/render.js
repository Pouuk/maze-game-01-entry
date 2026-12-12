// Everything the eye sees: the lantern-lit maze, the fog that lifts as you explore, the
// minimap that fills in, the HUD, and the title, pause, level, win and game-over screens.
// The canvas is a fixed 1280x800 logical area, scaled to the window.

import { BOARD, FIELD, FONT, LEVELS, LIGHT, PALETTE, PANEL } from './config.js';
import { FLOOR, isDeadEnd, keyOf } from './maze.js';
import { lightRadius } from './player.js';
import { TOOL_DEFS } from './tools.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL = 'level';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

/** The maze cell under canvas pixel (x, y), or null when it is not on the board. */
export function cellAt(state, x, y) {
  const size = state.maze.size;
  const cell = BOARD.size / size;
  const cx = Math.floor((x - BOARD.x) / cell);
  const cy = Math.floor((y - BOARD.y) / cell);
  if (cx < 0 || cy < 0 || cx >= size || cy >= size) return null;
  return { x: cx, y: cy };
}

/** The pixel rect of a maze cell, in canvas coordinates. */
function cellRect(state, x, y) {
  const size = state.maze.size;
  const cell = BOARD.size / size;
  return { x: BOARD.x + x * cell, y: BOARD.y + y * cell, w: cell, h: cell };
}

function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, 0, 2, 4, 2);
  ctx.bezierCurveTo(6, 2, 8, 4, 8, 5);
  ctx.bezierCurveTo(8, 4, 10, 2, 12, 2);
  ctx.bezierCurveTo(16, 2, 16, 8, 8, 14);
  ctx.closePath();
  ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, x, y, radius, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawMaze(state) {
    const maze = state.maze;
    const size = maze.size;
    const cell = BOARD.size / size;
    const player = state.player;
    const radius = lightRadius(player, LIGHT.radius, LIGHT.oilRadius);
    // On the title screen the fog lifts everywhere, so the whole maze reads at a glance.
    const noFog = state.screen === 'title';
    const seen = (x, y) => {
      if (noFog) return true;
      const dx = x - player.x;
      const dy = y - player.y;
      return Math.abs(dx) + Math.abs(dy) <= radius;
    };

    ctx.fillStyle = PALETTE.floorDark;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.size, BOARD.size);

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const rect = cellRect(state, x, y);
        const explored = state.explored.has(keyOf(x, y));
        if (maze.at(x, y) !== FLOOR) {
          if (!explored) continue;
          ctx.fillStyle = seen(x, y) ? PALETTE.wall : '#26344f';
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
          if (seen(x, y)) {
            ctx.fillStyle = PALETTE.wallTop;
            ctx.fillRect(rect.x, rect.y, rect.w, Math.max(2, cell * 0.12));
            ctx.fillStyle = PALETTE.wallEdge;
            ctx.fillRect(rect.x, rect.y + rect.h - 1, rect.w, 1);
          }
          continue;
        }
        if (!explored) continue;
        ctx.fillStyle = seen(x, y) ? PALETTE.floor : PALETTE.floorSeen;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        if (seen(x, y) && isDeadEnd(maze, x, y) && !(x === maze.exit.x && y === maze.exit.y)) {
          ctx.fillStyle = 'rgba(124, 106, 168, 0.55)';
          ctx.beginPath();
          ctx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.max(2, cell * 0.1), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Traps, doors, keys, pickups and embers, only where the lantern reaches.
    const drawIfSeen = (x, y, draw) => {
      if (seen(x, y)) draw(cellRect(state, x, y));
    };
    for (const k of maze.traps) {
      const [x, y] = k.split(',').map(Number);
      drawIfSeen(x, y, (rect) => {
        ctx.fillStyle = PALETTE.trap;
        ctx.beginPath();
        ctx.moveTo(rect.x + rect.w * 0.5, rect.y + rect.h * 0.18);
        ctx.lineTo(rect.x + rect.w * 0.82, rect.y + rect.h * 0.82);
        ctx.lineTo(rect.x + rect.w * 0.18, rect.y + rect.h * 0.82);
        ctx.closePath();
        ctx.fill();
      });
    }
    for (const [k, door] of maze.doors) {
      const [x, y] = k.split(',').map(Number);
      drawIfSeen(x, y, (rect) => {
        ctx.fillStyle = door.locked ? PALETTE.door : '#4c3a78';
        ctx.fillRect(rect.x + rect.w * 0.12, rect.y + rect.h * 0.08, rect.w * 0.76, rect.h * 0.84);
        ctx.fillStyle = door.locked ? '#d6c8ff' : '#8b7bb8';
        ctx.beginPath();
        ctx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.max(2, cell * 0.09), 0, Math.PI * 2);
        ctx.fill();
      });
    }
    for (const k of maze.keys) {
      const [x, y] = k.split(',').map(Number);
      drawIfSeen(x, y, (rect) => {
        ctx.strokeStyle = PALETTE.key;
        ctx.lineWidth = Math.max(2, cell * 0.09);
        ctx.beginPath();
        ctx.arc(rect.x + rect.w * 0.38, rect.y + rect.h * 0.42, cell * 0.16, 0, Math.PI * 2);
        ctx.moveTo(rect.x + rect.w * 0.52, rect.y + rect.h * 0.55);
        ctx.lineTo(rect.x + rect.w * 0.82, rect.y + rect.h * 0.8);
        ctx.moveTo(rect.x + rect.w * 0.68, rect.y + rect.h * 0.68);
        ctx.lineTo(rect.x + rect.w * 0.62, rect.y + rect.h * 0.82);
        ctx.stroke();
      });
    }
    for (const [k, kind] of maze.pickups) {
      const [x, y] = k.split(',').map(Number);
      drawIfSeen(x, y, (rect) => {
        const color = TOOL_DEFS[kind].color;
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(3, cell * 0.26), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0d1320';
        ctx.font = `bold ${Math.max(9, cell * 0.42)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(kind === 'bomb' ? 'B' : kind === 'oil' ? 'L' : 'C', cx, cy + 1);
      });
    }
    for (const k of maze.embers) {
      const [x, y] = k.split(',').map(Number);
      drawIfSeen(x, y, (rect) => {
        drawStar(ctx, rect.x + rect.w / 2, rect.y + rect.h / 2, Math.max(3, cell * 0.2), PALETTE.ember);
      });
    }

    // The exit: a green portal that pulses, always drawn once its cell is explored.
    const exitRect = cellRect(state, maze.exit.x, maze.exit.y);
    if (state.explored.has(keyOf(maze.exit.x, maze.exit.y))) {
      const pulse = 0.75 + 0.25 * Math.sin(Date.now() / 280);
      const cx = exitRect.x + exitRect.w / 2;
      const cy = exitRect.y + exitRect.h / 2;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.9 * pulse);
      glow.addColorStop(0, 'rgba(52, 211, 153, 0.85)');
      glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(exitRect.x - cell, exitRect.y - cell, cell * 3, cell * 3);
      ctx.fillStyle = PALETTE.exit;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, cell * 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06281c';
      ctx.font = `bold ${Math.max(9, cell * 0.4)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT', cx, cy + 1);
    }

    // The compass needle, when it burns: a gold arrow from the player toward the exit.
    if (player.compassLeft > 0) {
      const dx = maze.exit.x - player.x;
      const dy = maze.exit.y - player.y;
      const angle = Math.atan2(dy, dx);
      const px = BOARD.x + (player.rx + 0.5) * cell;
      const py = BOARD.y + (player.ry + 0.5) * cell;
      const len = cell * 1.1;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = PALETTE.compass;
      ctx.beginPath();
      ctx.moveTo(len, 0);
      ctx.lineTo(-len * 0.4, len * 0.32);
      ctx.lineTo(-len * 0.4, -len * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // The lantern keeper: a warm glow and a bright core that slides between cells.
    const px = BOARD.x + (player.rx + 0.5) * cell;
    const py = BOARD.y + (player.ry + 0.5) * cell;
    const glowRadius = cell * (2.2 + (player.oilLeft > 0 ? 1.2 : 0));
    const glow = ctx.createRadialGradient(px, py, 2, px, py, glowRadius);
    glow.addColorStop(0, 'rgba(242, 201, 76, 0.35)');
    glow.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - glowRadius, py - glowRadius, glowRadius * 2, glowRadius * 2);
    const blink = player.invulnerable > 0 && Math.floor(Date.now() / 120) % 2 === 0;
    if (!blink) {
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(5, cell * 0.32), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.playerRing;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#0d1320';
      ctx.beginPath();
      ctx.arc(px + player.facing.x * cell * 0.12, py + player.facing.y * cell * 0.12, Math.max(2, cell * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating notes: pickups, costs and warnings, rising and fading.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const floater of state.floaters) {
      const rect = cellRect(state, floater.x, floater.y);
      const alpha = Math.min(1, floater.life / 0.6);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = floater.color;
      ctx.font = `bold ${Math.max(12, cell * 0.42)}px ${FONT}`;
      ctx.fillText(floater.text, rect.x + rect.w / 2, rect.y - (1.4 - floater.life) * 26);
      ctx.globalAlpha = 1;
    }

    // Board frame.
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD.x - 1, BOARD.y - 1, BOARD.size + 2, BOARD.size + 2);
  }

  function drawMinimap(state) {
    const maze = state.maze;
    const size = maze.size;
    const mapSize = 236;
    const cell = mapSize / size;
    const ox = PANEL.x + 12;
    const oy = PANEL.y + 300;
    ctx.fillStyle = PALETTE.floorDark;
    ctx.fillRect(ox, oy, mapSize, mapSize);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (maze.at(x, y) !== FLOOR) continue;
        if (!state.explored.has(keyOf(x, y))) continue;
        ctx.fillStyle = '#33415e';
        ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    if (state.explored.has(keyOf(maze.exit.x, maze.exit.y))) {
      ctx.fillStyle = PALETTE.exit;
      ctx.fillRect(ox + maze.exit.x * cell - 1, oy + maze.exit.y * cell - 1, cell + 2, cell + 2);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(ox + (state.player.x + 0.5) * cell, oy + (state.player.y + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, oy, mapSize, mapSize);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('MAP — fills as you explore', ox, oy + mapSize + 18);
  }

  function drawPanel(state) {
    const player = state.player;
    const level = LEVELS[state.levelIndex];
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height);

    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Level ${state.levelIndex + 1} of ${LEVELS.length}`, PANEL.x + 16, PANEL.y + 34);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Maze ${level.size}×${level.size}  ·  ${level.traps} traps  ·  ${level.doors} locked doors`, PANEL.x + 16, PANEL.y + 58);

    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText('TOOLS', PANEL.x + 16, PANEL.y + 100);
    const tools = [
      ['bomb', 'Bomb [B] — blast a wall'],
      ['key', 'Key — opens a locked door'],
      ['oil', 'Lantern oil [L] — wider light'],
      ['compass', 'Compass [C] — point at exit'],
    ];
    tools.forEach(([kind, label], i) => {
      const y = PANEL.y + 126 + i * 34;
      ctx.fillStyle = TOOL_DEFS[kind].color;
      ctx.beginPath();
      ctx.arc(PANEL.x + 28, y - 5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d1320';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(kind === 'bomb' ? 'B' : kind === 'key' ? 'K' : kind === 'oil' ? 'L' : 'C', PANEL.x + 28, y - 1);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${label}  × ${player.inventory[kind]}`, PANEL.x + 46, y);
    });
    if (player.oilLeft > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Lantern burning bright: ${Math.ceil(player.oilLeft)}s`, PANEL.x + 16, PANEL.y + 268);
    }
    if (player.compassLeft > 0) {
      ctx.fillStyle = PALETTE.compass;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Compass pointing at the exit: ${Math.ceil(player.compassLeft)}s`, PANEL.x + 16, PANEL.y + 288);
    }

    drawMinimap(state);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    const help = [
      'Move: WASD / arrows, or click a lit tile',
      'Bomb: B, or click a wall beside you',
      'Oil: L · Compass: C · Pause: P · Mute: M',
      'Embers give +50 and +3s. Traps cost a heart.',
      'A dead end costs 3s — feel it coming: a violet',
      'wisp marks the corridor before the end.',
    ];
    help.forEach((line, i) => ctx.fillText(line, PANEL.x + 16, PANEL.y + 590 + i * 20));
  }

  function drawTopBar(state, best) {
    const player = state.player;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(FIELD.width, 64);
    ctx.stroke();

    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LUMEN LABYRINTH', 24, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('a maze of lantern light', 250, 34);

    for (let i = 0; i < 3; i += 1) {
      drawHeart(ctx, 560 + i * 30, 32, 22, i < player.hearts);
    }

    const lowTime = state.timeLeft <= 30;
    ctx.fillStyle = lowTime ? PALETTE.trap : PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(formatTime(state.timeLeft), 760, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('TIME', 760, 54);

    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.runScore + state.score}`, 1100, 33);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`BEST ${Math.max(best, state.runScore + state.score)}`, 1100, 54);
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, accent, alpha = 0.82) {
    ctx.fillStyle = `rgba(10, 14, 23, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = accent ?? PALETTE.gold;
    ctx.font = `bold 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 350 + i * 32));
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    if (screen === SCREEN_TITLE) {
      drawMaze(state);
      drawTopBar(state, best);
      drawPanel(state);
      overlay('LUMEN LABYRINTH', [
        'Five lantern-lit mazes. One way out of each.',
        'WASD or arrows to walk · click a lit tile to go there',
        'Bombs break walls · keys open doors · embers buy time',
        'A wrong turn costs you. A dead end costs 3 seconds.',
        '',
        'Press Enter or click to light your lantern',
      ], undefined, 0.66);
      return;
    }

    drawMaze(state);
    drawTopBar(state, best);
    drawPanel(state);

    if (state.messageT > 0 && state.message) {
      ctx.fillStyle = 'rgba(13, 19, 32, 0.9)';
      const width = ctx.measureText(state.message).width + 36;
      ctx.fillRect((FIELD.width - width) / 2, 716, width, 40);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.strokeRect((FIELD.width - width) / 2, 716, width, 40);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.message, FIELD.width / 2, 737);
      ctx.textAlign = 'left';
    }

    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Enter to keep walking'], PALETTE.muted);
    } else if (screen === SCREEN_LEVEL) {
      const bonus = state.levelBonus ?? { time: 0, hearts: 0, gained: 0 };
      overlay(`LEVEL ${state.levelIndex + 1} CLEAR`, [
        `Time bonus  +${bonus.time}`,
        `Heart bonus  +${bonus.hearts}`,
        `Level score  +${bonus.gained}   ·   Total ${state.runScore}`,
        '',
        'Press Enter for the next maze — it is bigger, darker,',
        'and hungrier than this one.',
      ], PALETTE.exit);
    } else if (screen === SCREEN_WIN) {
      overlay('THE LABYRINTH IS LIT', [
        `You found every exit. Total score ${state.runScore}.`,
        `${state.stats.steps} steps  ·  ${state.stats.embers} embers  ·  ${state.stats.trapsHit} traps survived`,
        `${state.stats.bombsUsed} walls blasted  ·  ${state.stats.deadEnds} dead ends paid for`,
        '',
        'Press Enter to walk it all again',
      ], PALETTE.exit);
    } else if (screen === SCREEN_OVER) {
      overlay('THE LIGHT GOES OUT', [
        state.overReason,
        `You reached level ${state.levelIndex + 1} with ${state.runScore + state.score} points.`,
        '',
        'Press Enter to light the lantern again',
      ], PALETTE.trap);
    }
  }

  return { draw };
}
