// Rendering: everything the player sees, drawn on one canvas — the soil bed with
// its plants at every stage, the gardener with the tool in hand, the season
// calendar, the market board, the shop, the seed and tool toolbar. Nothing here
// changes the game state; it only reads it.
import {
  BED, CROPS, CROP_ORDER, TOOLS, TOOL_ORDER, STAGES, SEASON_NAMES,
  LAST_DAY, LAYOUT, TOOLBAR, WEATHER,
} from './config.js';
import { seasonOf, dayInSeason } from './seasons.js';
import { canDeliver, orderLine } from './orders.js';
import { plotStatus } from './plants.js';
import { isMuted } from './audio.js';

const CREAM = '#f7f2e3';
const PANEL = '#fffdf4';
const INK = '#3d3126';
const MUTED = '#8a7d68';
const LEAF_DARK = '#386641';
const BAR_GREEN = '#4c7a45';
const BAR_DARK = '#3a5f36';
const SOIL_DRY = '#a4714a';
const SOIL_WET = '#7a4a2f';
const GOLD = '#e9a319';
const SEASON_COLORS = { spring: '#a7c957', summer: '#f4b942', autumn: '#e07a2f', winter: '#a8c3d1' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 'normal', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** The plot index under a canvas point, or -1. */
export function plotIndexAt(x, y) {
  const g = LAYOUT.garden;
  const relX = x - g.x;
  const relY = y - g.y;
  const step = BED.tile + BED.gap;
  if (relX < 0 || relY < 0 || relX >= BED_WIDTH || relY >= BED_HEIGHT) return -1;
  const col = Math.floor(relX / step);
  const row = Math.floor(relY / step);
  if (col >= BED.cols || row >= BED.rows) return -1;
  if (relX % step >= BED.tile || relY % step >= BED.tile) return -1;
  return row * BED.cols + col;
}

/** Top-left of a plot's tile, for drawing and for the gardener's feet. */
export function plotXY(index) {
  const col = index % BED.cols;
  const row = Math.floor(index / BED.cols);
  const step = BED.tile + BED.gap;
  return { x: LAYOUT.garden.x + col * step, y: LAYOUT.garden.y + row * step };
}

const BED_WIDTH = BED.cols * BED.tile + (BED.cols - 1) * BED.gap;
const BED_HEIGHT = BED.rows * BED.tile + (BED.rows - 1) * BED.gap;

/** Toolbar slot rectangles, shared by drawing and hit testing. */
export function toolbarSlots() {
  const tb = LAYOUT.toolbar;
  const y = tb.y + 16;
  const seeds = [];
  let x = tb.x + 8;
  for (const id of CROP_ORDER) {
    seeds.push({ id, x, y, w: 96, h: 88 });
    x += 96 + TOOLBAR.seedSlot.gap;
  }
  x += 16;
  const tools = [];
  for (const id of TOOL_ORDER) {
    tools.push({ id, x, y, w: 96, h: 88 });
    x += 96 + TOOLBAR.toolSlot.gap;
  }
  x += 16;
  const endDay = { x, y, w: 140, h: 88 };
  return { seeds, tools, endDay };
}

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/**
 * What a click at (x, y) hits: a plot, a seed slot, a tool slot, the End Day
 * button, a Deliver button, a shop Buy button, the Sell button, the mute button,
 * or nothing at all.
 */
export function hitTest(state, x, y) {
  const plot = plotIndexAt(x, y);
  if (plot >= 0) return { kind: 'plot', index: plot };
  const slots = toolbarSlots();
  for (const s of slots.seeds) if (inside(s, x, y)) return { kind: 'seed', id: s.id };
  for (const s of slots.tools) if (inside(s, x, y)) return { kind: 'tool', id: s.id };
  if (inside(slots.endDay, x, y)) return { kind: 'endDay' };
  if (inside({ x: 1224, y: 14, w: 32, h: 32 }, x, y)) return { kind: 'mute' };
  if (inside({ x: 1184, y: 14, w: 32, h: 32 }, x, y)) return { kind: 'help' };
  const panel = panelButtons(state);
  for (const b of panel) if (inside(b, x, y)) return b.hit;
  return { kind: 'none' };
}

/** Buttons in the right panel, with their rectangles. The y progression here
 * must match drawPanel's exactly: order rows from p.y + 32 in steps of 54,
 * seed rows from p.y + 206 in steps of 23, fertilizer and can rows after them,
 * the Sell button at p.y + 432. */
export function panelButtons(state) {
  const out = [];
  const p = LAYOUT.panel;
  let y = p.y + 32;
  for (const order of state.orders) {
    if (!order.done) {
      out.push({
        x: p.x + 300, y: y + 8, w: 82, h: 30,
        hit: { kind: 'deliver', orderId: order.id },
      });
    }
    y += 54;
  }
  y = p.y + 206;
  for (const id of CROP_ORDER) {
    out.push({
      x: p.x + 316, y, w: 66, h: 20,
      hit: { kind: 'buySeed', id },
    });
    y += 23;
  }
  out.push({ x: p.x + 316, y, w: 66, h: 20, hit: { kind: 'buyFertilizer' } });
  y += 23;
  out.push({ x: p.x + 316, y, w: 66, h: 20, hit: { kind: 'buyCan' } });
  out.push({
    x: p.x + 300, y: p.y + 432, w: 82, h: 30, hit: { kind: 'sell' },
  });
  return out;
}

// ---- plants ----

function drawLeaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size / 3, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStem(ctx, x, y0, y1, color, width = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
}

/** Draw one crop at a growth stage, centred at (cx, baseY), swaying with time. */
export function drawCrop(ctx, cropId, stage, cx, baseY, scale, time, wilted) {
  const crop = CROPS[cropId];
  const sway = Math.sin(time * 1.4 + cx * 0.05) * 2 * scale;
  const leaf = wilted ? '#8a7d5a' : crop.leaf;
  const ripeLeaf = wilted ? '#8a7d5a' : crop.ripeLeaf;
  const fruit = crop.fruit;
  ctx.save();
  ctx.translate(sway, 0);
  if (stage === 0) {
    ctx.fillStyle = '#6b4a2f';
    for (const dx of [-8, 0, 8]) circle(ctx, cx + dx * scale, baseY - 4 * scale, 2.5 * scale);
    ctx.restore();
    return;
  }
  if (stage === 1) {
    drawStem(ctx, cx, baseY, baseY - 12 * scale, leaf);
    drawLeaf(ctx, cx - 5 * scale, baseY - 12 * scale, 12 * scale, -0.7, leaf);
    drawLeaf(ctx, cx + 5 * scale, baseY - 12 * scale, 12 * scale, 0.7, leaf);
    ctx.restore();
    return;
  }
  const height = stage === 2 ? 26 : stage === 3 ? 36 : 40;
  drawStem(ctx, cx, baseY, baseY - height * scale, leaf, 4);
  for (const [dx, dy, angle] of [[-10, -14, -0.9], [10, -18, 0.9], [-8, -26, -0.6], [8, -28, 0.6]]) {
    drawLeaf(ctx, cx + dx * scale, baseY + dy * scale, 16 * scale, angle, stage >= 3 ? ripeLeaf : leaf);
  }
  if (stage === 3) {
    ctx.fillStyle = '#f7f2e3';
    circle(ctx, cx - 6 * scale, baseY - 38 * scale, 3 * scale);
    circle(ctx, cx + 7 * scale, baseY - 34 * scale, 3 * scale);
  }
  if (stage === 4) {
    ctx.fillStyle = fruit;
    if (cropId === 'lettuce') {
      ellipse(ctx, cx, baseY - 12 * scale, 20 * scale, 13 * scale);
      ellipse(ctx, cx, baseY - 18 * scale, 14 * scale, 9 * scale);
    } else if (cropId === 'carrot') {
      for (const dx of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * scale - 5 * scale, baseY - 2 * scale);
        ctx.lineTo(cx + dx * scale + 5 * scale, baseY - 2 * scale);
        ctx.lineTo(cx + dx * scale, baseY - 16 * scale);
        ctx.closePath();
        ctx.fill();
      }
    } else if (cropId === 'sunflower') {
      drawStem(ctx, cx, baseY, baseY - 58 * scale, leaf, 4);
      for (let p = 0; p < 8; p += 1) {
        const a = (p / 8) * Math.PI * 2;
        ctx.fillStyle = '#f7c948';
        ellipse(ctx, cx + Math.cos(a) * 13 * scale, baseY - 58 * scale + Math.sin(a) * 13 * scale, 7 * scale, 4 * scale);
      }
      ctx.fillStyle = '#6b4a2f';
      circle(ctx, cx, baseY - 58 * scale, 9 * scale);
    } else if (cropId === 'pumpkin') {
      ellipse(ctx, cx, baseY - 10 * scale, 24 * scale, 17 * scale);
      ctx.strokeStyle = '#c96a1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 26 * scale);
      ctx.quadraticCurveTo(cx - 4 * scale, baseY - 10 * scale, cx, baseY + 4 * scale);
      ctx.stroke();
    } else {
      // tomato and strawberry: round fruit dotted on the bush
      for (const [dx, dy, r] of [[-12, -16, 6], [10, -22, 6], [0, -10, 5], [-4, -28, 5]]) {
        circle(ctx, cx + dx * scale, baseY + dy * scale, r * scale);
      }
    }
  }
  ctx.restore();
}

function drawWeeds(ctx, x, y, time) {
  ctx.strokeStyle = '#5c8a3c';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    const bx = x + 14 + i * 14;
    const sway = Math.sin(time * 2 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(bx, y + 78);
    ctx.quadraticCurveTo(bx + sway, y + 60, bx + sway * 2, y + 48);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8f3d8';
  circle(ctx, x + 20, y + 50, 2);
  circle(ctx, x + 62, y + 46, 2);
}

function drawPests(ctx, cx, baseY, time) {
  ctx.fillStyle = '#3d3126';
  for (let i = 0; i < 3; i += 1) {
    const px = cx - 12 + i * 12 + Math.sin(time * 3 + i * 2) * 2;
    circle(ctx, px, baseY - 26 - (i % 2) * 8, 3);
  }
}

// ---- the gardener ----

function drawGardener(ctx, state, time) {
  const pos = plotXY(state.cursor);
  const cx = pos.x + BED.tile / 2;
  const feetY = pos.y + BED.tile - 8;
  const bob = Math.sin(time * 2) * 1.5;
  // shadow
  ctx.fillStyle = 'rgba(61,49,38,0.18)';
  ellipse(ctx, cx, feetY + 2, 22, 6);
  // legs / overalls
  ctx.fillStyle = '#4a6fa5';
  ctx.fillRect(cx - 11, feetY - 26 + bob, 9, 26);
  ctx.fillRect(cx + 2, feetY - 26 + bob, 9, 26);
  // body
  ctx.fillStyle = '#e07a2f';
  roundRect(ctx, cx - 14, feetY - 48 + bob, 28, 26, 8);
  ctx.fill();
  // arms: one holds the tool out toward the plot
  ctx.strokeStyle = '#e07a2f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx + 12, feetY - 42 + bob);
  ctx.lineTo(cx + 24, feetY - 30 + bob);
  ctx.stroke();
  // head
  ctx.fillStyle = '#f2c9a0';
  circle(ctx, cx, feetY - 56 + bob, 11);
  // straw hat
  ctx.fillStyle = '#e9c46a';
  ellipse(ctx, cx, feetY - 62 + bob, 17, 5);
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(cx, feetY - 64 + bob, 9, Math.PI, 0);
  ctx.fill();
  // the tool in hand
  const tx = cx + 30;
  const ty = feetY - 28 + bob;
  if (state.selectedSeed !== null) {
    ctx.fillStyle = '#8a5a3b';
    ellipse(ctx, tx, ty, 8, 5);
    ctx.fillStyle = CROPS[state.selectedSeed].fruit;
    circle(ctx, tx - 3, ty - 4, 2.5);
    circle(ctx, tx + 3, ty - 4, 2.5);
  } else if (state.selectedTool === 'can') {
    ctx.fillStyle = '#5b8db2';
    roundRect(ctx, tx - 4, ty - 10, 18, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#4a7a9e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx + 14, ty - 6);
    ctx.lineTo(tx + 26, ty + 2);
    ctx.stroke();
    if (state.waterFx > 0) {
      ctx.fillStyle = '#7ec8e3';
      for (let i = 0; i < 4; i += 1) {
        circle(ctx, tx + 24 + i * 3, ty + 8 + i * 4 + (1 - state.waterFx) * 14, 2);
      }
    }
  } else if (state.selectedTool === 'hoe') {
    ctx.strokeStyle = '#8a5a3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 16);
    ctx.lineTo(tx + 10, ty + 8);
    ctx.stroke();
    ctx.fillStyle = '#b8b0a0';
    ctx.beginPath();
    ctx.moveTo(tx - 4, ty - 18);
    ctx.lineTo(tx + 12, ty - 14);
    ctx.lineTo(tx + 8, ty - 8);
    ctx.lineTo(tx - 2, ty - 12);
    ctx.closePath();
    ctx.fill();
  } else if (state.selectedTool === 'basket') {
    ctx.fillStyle = '#b08954';
    ctx.beginPath();
    ctx.moveTo(tx - 8, ty - 8);
    ctx.lineTo(tx + 12, ty - 8);
    ctx.lineTo(tx + 8, ty + 6);
    ctx.lineTo(tx - 4, ty + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a5a3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx + 2, ty - 8, 7, Math.PI, 0);
    ctx.stroke();
  } else if (state.selectedTool === 'fertilizer') {
    ctx.fillStyle = '#f2e6c9';
    roundRect(ctx, tx - 6, ty - 12, 16, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#6a994e';
    text(ctx, '✿', tx + 2, ty + 3, 12, '#6a994e', 'bold', 'center');
  }
}

// ---- the whole scene ----

export function drawScene(ctx, state, time) {
  ctx.clearRect(0, 0, 1280, 800);
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, 1280, 800);
  drawTopBar(ctx, state);
  drawCalendar(ctx, state);
  drawGarden(ctx, state, time);
  drawPanel(ctx, state);
  drawToolbar(ctx, state);
  drawMessage(ctx, state);
  if (state.screen === 'title') drawTitleCard(ctx, state);
  if (state.screen === 'over') drawOverCard(ctx, state);
  if (state.showHelp) drawHelpCard(ctx);
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = BAR_GREEN;
  ctx.fillRect(0, 0, 1280, 60);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 56, 1280, 4);
  text(ctx, '☀ Sunnyplot', 24, 38, 26, '#fffdf4', 'bold');
  text(ctx, 'a pocket garden', 190, 38, 13, '#d9e8c9');
  // coins
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, 330, 12, 150, 36, 18);
  ctx.fill();
  text(ctx, `🪙 ${state.coins} coins`, 348, 36, 17, '#ffe9a8', 'bold');
  // stars toward the fair
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, 492, 12, 190, 36, 18);
  ctx.fill();
  let stars = '';
  for (let i = 0; i < 5; i += 1) stars += i < state.stars ? '★' : '☆';
  text(ctx, `${stars}  ${state.stars}/5 stars`, 508, 36, 17, '#ffe9a8', 'bold');
  // day and season
  const season = seasonOf(state.day);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, 694, 12, 250, 36, 18);
  ctx.fill();
  text(ctx, `Day ${state.day} of ${LAST_DAY} · ${SEASON_NAMES[season]} ${dayInSeason(state.day)}/10`, 710, 36, 16, '#fffdf4', 'bold');
  // weather
  const weather = WEATHER[state.weather];
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, 956, 12, 150, 36, 18);
  ctx.fill();
  const weatherIcon = { sunny: '☀', cloudy: '☁', rain: '🌧', heatwave: '🔥' }[state.weather] ?? '☀';
  text(ctx, `${weatherIcon} ${weather.label}`, 972, 36, 16, '#fffdf4', 'bold');
  // help + mute
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, 1184, 14, 32, 32, 8);
  ctx.fill();
  text(ctx, '?', 1200, 37, 18, '#fffdf4', 'bold', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, 1224, 14, 32, 32, 8);
  ctx.fill();
  text(ctx, isMuted() ? '🔇' : '🔊', 1240, 37, 15, '#fffdf4', 'bold', 'center');
}

function drawCalendar(ctx, state) {
  const cal = LAYOUT.calendar;
  const cellW = cal.w / LAST_DAY;
  for (let day = 1; day <= LAST_DAY; day += 1) {
    const season = seasonOf(day);
    const x = cal.x + (day - 1) * cellW;
    ctx.fillStyle = SEASON_COLORS[season];
    ctx.globalAlpha = day < state.day ? 0.35 : day === state.day ? 1 : 0.75;
    roundRect(ctx, x + 1, cal.y, cellW - 2, cal.h, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (day === state.day) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRect(ctx, x + 1, cal.y, cellW - 2, cal.h, 4);
      ctx.stroke();
    }
    if (day === state.day || day % 5 === 1) {
      text(ctx, String(day), x + cellW / 2, cal.y + 18, 11, day === state.day ? INK : '#fffdf4', 'bold', 'center');
    }
  }
}

function drawGarden(ctx, state, time) {
  const g = LAYOUT.garden;
  // grass around the beds
  ctx.fillStyle = '#8fbc6b';
  roundRect(ctx, g.x - 12, g.y - 12, BED_WIDTH + 24, BED_HEIGHT + 24, 16);
  ctx.fill();
  // butterflies drifting over the grass
  for (let i = 0; i < 3; i += 1) {
    const bx = g.x + 40 + ((time * 12 + i * 260) % (BED_WIDTH - 80));
    const by = g.y - 4 + Math.sin(time * 1.5 + i * 2) * 6;
    ctx.fillStyle = ['#f4a900', '#e63956', '#7ec8e3'][i];
    ellipse(ctx, bx - 4, by, 5, 3);
    ellipse(ctx, bx + 4, by, 5, 3);
  }
  for (let index = 0; index < state.plots.length; index += 1) {
    const plot = state.plots[index];
    const pos = plotXY(index);
    const wet = plot.water >= 30;
    ctx.fillStyle = wet ? SOIL_WET : SOIL_DRY;
    roundRect(ctx, pos.x, pos.y, BED.tile, BED.tile, 10);
    ctx.fill();
    // tilled rows
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    for (let r = 1; r < 4; r += 1) {
      ctx.beginPath();
      ctx.moveTo(pos.x + 8, pos.y + r * 24);
      ctx.lineTo(pos.x + BED.tile - 8, pos.y + r * 24);
      ctx.stroke();
    }
    // water meter: a blue strip at the tile's foot
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(pos.x + 8, pos.y + BED.tile - 10, BED.tile - 16, 4);
    ctx.fillStyle = plot.water < 30 ? '#e07a2f' : '#5b8db2';
    ctx.fillRect(pos.x + 8, pos.y + BED.tile - 10, (BED.tile - 16) * (plot.water / 100), 4);
    if (plot.crop !== null) {
      drawCrop(ctx, plot.crop, plot.stage, pos.x + BED.tile / 2, pos.y + BED.tile - 14, 1, time, plot.wilted);
      if (plot.wilted) {
        text(ctx, '💧', pos.x + BED.tile - 16, pos.y + 22, 16, '#fff', 'bold', 'center');
      }
    }
    if (plot.weed) drawWeeds(ctx, pos.x, pos.y, time);
    if (plot.pest) drawPests(ctx, pos.x + BED.tile / 2, pos.y + BED.tile - 14, time);
    // cursor highlight
    if (index === state.cursor && state.screen === 'play') {
      ctx.strokeStyle = '#fffdf4';
      ctx.lineWidth = 3;
      roundRect(ctx, pos.x - 2, pos.y - 2, BED.tile + 4, BED.tile + 4, 12);
      ctx.stroke();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      roundRect(ctx, pos.x + 2, pos.y + 2, BED.tile - 4, BED.tile - 4, 9);
      ctx.stroke();
    }
  }
  // the gardener stands on the cursor tile
  if (state.screen === 'play') drawGardener(ctx, state, time);
  // tooltip for the cursor plot
  if (state.screen === 'play') {
    const plot = state.plots[state.cursor];
    text(ctx, plotStatus(plot), g.x + 4, g.y + BED_HEIGHT + 20, 13, INK);
  }
}

function drawPanel(ctx, state) {
  const p = LAYOUT.panel;
  ctx.fillStyle = PANEL;
  roundRect(ctx, p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#e3d9bd';
  ctx.lineWidth = 1;
  roundRect(ctx, p.x, p.y, p.w, p.h, 14);
  ctx.stroke();
  let y = p.y + 24;
  text(ctx, '🧺 Market Orders', p.x + 16, y, 16, INK, 'bold');
  text(ctx, 'deliver for coins + stars', p.x + 182, y, 11, MUTED);
  y += 8;
  for (const order of state.orders) {
    const rect = { x: p.x + 12, y, w: p.w - 24, h: 46 };
    ctx.fillStyle = order.done ? '#eef3e4' : '#f7f2e3';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    text(ctx, orderLine(order), rect.x + 10, rect.y + 19, 13, order.done ? MUTED : INK, 'bold');
    text(ctx, `+${order.reward} coins · ${order.stars}★`, rect.x + 10, rect.y + 36, 11, MUTED);
    if (!order.done) {
      const ready = canDeliver(order, state.basket);
      ctx.fillStyle = ready ? BAR_GREEN : '#c9bda6';
      roundRect(ctx, p.x + 300, y + 8, 82, 30, 8);
      ctx.fill();
      text(ctx, 'Deliver', p.x + 341, y + 28, 13, '#fffdf4', 'bold', 'center');
    } else {
      text(ctx, '✓ done', p.x + 341, y + 28, 13, BAR_GREEN, 'bold', 'center');
    }
    y += 54;
  }
  y += 4;
  text(ctx, '🌱 Seed Shop', p.x + 16, y, 16, INK, 'bold');
  text(ctx, 'click Buy, then plant from the toolbar', p.x + 138, y, 11, MUTED);
  y += 8;
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    text(ctx, crop.name, p.x + 16, y + 15, 13, INK, 'bold');
    text(ctx, `${crop.days}d · ${crop.sell}c each`, p.x + 120, y + 15, 11, MUTED);
    text(ctx, `have ${state.seeds[id] ?? 0}`, p.x + 240, y + 15, 11, MUTED);
    ctx.fillStyle = state.coins >= crop.seedCost ? '#fffdf4' : '#efe9d8';
    ctx.strokeStyle = '#c9bda6';
    roundRect(ctx, p.x + 316, y, 66, 20, 6);
    ctx.fill();
    ctx.stroke();
    text(ctx, `Buy ${crop.seedCost}c`, p.x + 349, y + 14, 11, state.coins >= crop.seedCost ? INK : MUTED, 'bold', 'center');
    y += 23;
  }
  ctx.fillStyle = '#fffdf4';
  ctx.strokeStyle = '#c9bda6';
  roundRect(ctx, p.x + 316, y, 66, 20, 6);
  ctx.fill();
  ctx.stroke();
  text(ctx, `Fert. ${5}c`, p.x + 349, y + 14, 11, INK, 'bold', 'center');
  text(ctx, `Fertilizer ×${state.fertilizer} — feeds a plant one stage`, p.x + 16, y + 15, 12, INK);
  y += 23;
  ctx.fillStyle = state.canLevel === 2 ? '#eef3e4' : '#fffdf4';
  ctx.strokeStyle = '#c9bda6';
  roundRect(ctx, p.x + 316, y, 66, 20, 6);
  ctx.fill();
  ctx.stroke();
  text(ctx, state.canLevel === 2 ? 'Owned ✓' : 'Buy 40c', p.x + 349, y + 14, 11, INK, 'bold', 'center');
  text(ctx, 'Brass can — waters the neighbours too', p.x + 16, y + 15, 12, INK);
  y += 34;
  text(ctx, '🧺 Harvest Basket', p.x + 16, y, 16, INK, 'bold');
  y += 8;
  const held = CROP_ORDER.filter((id) => (state.basket[id] ?? 0) > 0);
  if (held.length === 0) {
    text(ctx, 'Empty — pick ripe crops with the basket tool.', p.x + 16, y + 16, 12, MUTED);
  } else {
    const line = held.map((id) => `${state.basket[id]}× ${CROPS[id].name}`).join(' · ');
    text(ctx, line, p.x + 16, y + 16, 12, INK);
  }
  const total = CROP_ORDER.reduce((sum, id) => sum + (state.basket[id] ?? 0) * CROPS[id].sell, 0);
  ctx.fillStyle = total > 0 ? BAR_GREEN : '#c9bda6';
  roundRect(ctx, p.x + 300, y, 82, 30, 8);
  ctx.fill();
  text(ctx, `Sell ${total}c`, p.x + 341, y + 20, 13, '#fffdf4', 'bold', 'center');
}

function drawToolbar(ctx, state) {
  const tb = LAYOUT.toolbar;
  ctx.fillStyle = PANEL;
  roundRect(ctx, tb.x, tb.y, tb.w, tb.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#e3d9bd';
  roundRect(ctx, tb.x, tb.y, tb.w, tb.h, 14);
  ctx.stroke();
  const slots = toolbarSlots();
  text(ctx, 'SEEDS', tb.x + 8, tb.y + 12, 11, MUTED, 'bold');
  text(ctx, 'TOOLS', tb.x + 8 + 6 * 104 + 5 * 8 + 16, tb.y + 12, 11, MUTED, 'bold');
  for (const slot of slots.seeds) {
    const crop = CROPS[slot.id];
    const selected = state.selectedSeed === slot.id;
    ctx.fillStyle = selected ? '#dcebc8' : '#f7f2e3';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? BAR_GREEN : '#d8cdb2';
    ctx.lineWidth = selected ? 3 : 1;
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    ctx.stroke();
    ctx.lineWidth = 1;
    drawCrop(ctx, slot.id, 4, slot.x + slot.w / 2, slot.y + 42, 0.55, 0, false);
    text(ctx, crop.name, slot.x + slot.w / 2, slot.y + 64, 12, INK, 'bold', 'center');
    const count = state.seeds[slot.id] ?? 0;
    text(ctx, `×${count} · ${crop.seedCost}c`, slot.x + slot.w / 2, slot.y + 80, 11, count > 0 ? MUTED : '#c96a4a', 'bold', 'center');
  }
  for (const slot of slots.tools) {
    const tool = TOOLS[slot.id];
    const selected = state.selectedSeed === null && state.selectedTool === slot.id;
    ctx.fillStyle = selected ? '#dcebc8' : '#f7f2e3';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? BAR_GREEN : '#d8cdb2';
    ctx.lineWidth = selected ? 3 : 1;
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 10);
    ctx.stroke();
    ctx.lineWidth = 1;
    drawToolIcon(ctx, slot.id, slot.x + slot.w / 2, slot.y + 30, state);
    text(ctx, tool.name, slot.x + slot.w / 2, slot.y + 64, 12, INK, 'bold', 'center');
    text(ctx, `key ${tool.key}`, slot.x + slot.w / 2, slot.y + 80, 11, MUTED, 'center');
  }
  const end = slots.endDay;
  ctx.fillStyle = BAR_GREEN;
  roundRect(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.fill();
  text(ctx, '🌙 End Day', end.x + end.w / 2, end.y + 38, 17, '#fffdf4', 'bold', 'center');
  text(ctx, 'key N', end.x + end.w / 2, end.y + 60, 12, '#d9e8c9', 'normal', 'center');
  text(ctx, 'sleep & grow', end.x + end.w / 2, end.y + 78, 11, '#d9e8c9', 'normal', 'center');
}

function drawToolIcon(ctx, toolId, cx, cy, state) {
  if (toolId === 'can') {
    ctx.fillStyle = state.canLevel === 2 ? '#c98f2e' : '#5b8db2';
    roundRect(ctx, cx - 12, cy - 8, 24, 18, 4);
    ctx.fill();
    ctx.strokeStyle = '#4a7a9e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 4);
    ctx.lineTo(cx + 24, cy + 4);
    ctx.stroke();
    ctx.fillStyle = '#7ec8e3';
    circle(ctx, cx + 26, cy + 8, 2);
    circle(ctx, cx + 30, cy + 12, 2);
  } else if (toolId === 'hoe') {
    ctx.strokeStyle = '#8a5a3b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 12);
    ctx.lineTo(cx + 10, cy + 12);
    ctx.stroke();
    ctx.fillStyle = '#b8b0a0';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 16);
    ctx.lineTo(cx + 2, cy - 10);
    ctx.lineTo(cx - 2, cy - 2);
    ctx.lineTo(cx - 12, cy - 8);
    ctx.closePath();
    ctx.fill();
  } else if (toolId === 'basket') {
    ctx.fillStyle = '#b08954';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 6);
    ctx.lineTo(cx + 14, cy - 6);
    ctx.lineTo(cx + 10, cy + 10);
    ctx.lineTo(cx - 10, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d64541';
    circle(ctx, cx - 5, cy - 8, 4);
    circle(ctx, cx + 5, cy - 8, 4);
  } else {
    ctx.fillStyle = '#f2e6c9';
    roundRect(ctx, cx - 10, cy - 12, 20, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#6a994e';
    text(ctx, '✿', cx, cy + 7, 16, '#6a994e', 'bold', 'center');
  }
}

function drawMessage(ctx, state) {
  const m = LAYOUT.message;
  ctx.fillStyle = 'rgba(61,49,38,0.06)';
  roundRect(ctx, m.x, m.y, m.w, m.h, 8);
  ctx.fill();
  text(ctx, state.message, m.x + 12, m.y + 20, 14, INK);
  const keys = 'Arrows/WASD move · Enter applies · 1–6 seeds · C can · H hoe · B basket · F fertilizer · N end day';
  text(ctx, keys, m.x + m.w - 12, m.y + 20, 11, MUTED, 'normal', 'right');
}

function drawTitleCard(ctx, state) {
  ctx.fillStyle = 'rgba(61,49,38,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = PANEL;
  roundRect(ctx, 340, 180, 600, 380, 18);
  ctx.fill();
  text(ctx, '☀ Sunnyplot', 640, 250, 44, BAR_DARK, 'bold', 'center');
  text(ctx, 'a pocket garden', 640, 284, 18, MUTED, 'normal', 'center');
  text(ctx, 'Plant seeds, water them through the seasons,', 640, 330, 16, INK, 'normal', 'center');
  text(ctx, 'and fill the market stall’s orders before the fair.', 640, 354, 16, INK, 'normal', 'center');
  text(ctx, 'Earn ★★★★★ in 30 days to become the Golden Gardener.', 640, 378, 16, INK, 'normal', 'center');
  text(ctx, 'Watch the rain, mind the weeds, and never let', 640, 412, 14, MUTED, 'normal', 'center');
  text(ctx, 'a thirsty plant wilt two days in a row.', 640, 432, 14, MUTED, 'normal', 'center');
  ctx.fillStyle = BAR_GREEN;
  roundRect(ctx, 520, 470, 240, 52, 12);
  ctx.fill();
  text(ctx, 'Start gardening  →', 640, 503, 18, '#fffdf4', 'bold', 'center');
  text(ctx, 'click anywhere, or press Enter', 640, 548, 12, MUTED, 'normal', 'center');
}

function drawOverCard(ctx, state) {
  ctx.fillStyle = 'rgba(61,49,38,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = PANEL;
  roundRect(ctx, 340, 190, 600, 360, 18);
  ctx.fill();
  const won = state.stars >= 5;
  text(ctx, won ? '🏆 Golden Gardener!' : '🌻 The fair is over', 640, 260, 36, BAR_DARK, 'bold', 'center');
  text(ctx, won
    ? 'Five stars — the market stall sings your name.'
    : `${state.stars} of 5 stars. The garden keeps what you grew.`, 640, 300, 16, INK, 'normal', 'center');
  text(ctx, `Planted ${state.stats.planted} · watered ${state.stats.watered} · harvested ${state.stats.harvested}`, 640, 350, 15, INK, 'normal', 'center');
  text(ctx, `Sold ${state.stats.sold} crops · earned ${state.stats.earned} coins · ${state.coins} coins left`, 640, 376, 15, INK, 'normal', 'center');
  ctx.fillStyle = BAR_GREEN;
  roundRect(ctx, 520, 430, 240, 52, 12);
  ctx.fill();
  text(ctx, 'Play again  ↻', 640, 463, 18, '#fffdf4', 'bold', 'center');
  text(ctx, 'click anywhere, or press Enter', 640, 518, 12, MUTED, 'normal', 'center');
}

function drawHelpCard(ctx) {
  ctx.fillStyle = 'rgba(61,49,38,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = PANEL;
  roundRect(ctx, 330, 150, 620, 440, 18);
  ctx.fill();
  text(ctx, 'How to garden', 640, 200, 26, BAR_DARK, 'bold', 'center');
  const lines = [
    ['1. Pick a seed', 'in the toolbar, then click a soil plot to plant it.'],
    ['2. Water it', 'with the can. Soil holds water till tomorrow.'],
    ['3. End the day', 'with 🌙 End Day (N). Plants grow overnight.'],
    ['4. Hoe weeds', 'and aphids before they choke your crops.'],
    ['5. Harvest ripe crops', 'with the basket, sell them, or deliver orders.'],
    ['6. Mind the seasons', '— crops grow twice as fast in the season they love.'],
    ['7. Rain waters free', '— heatwaves dry the soil fast.'],
    ['8. Five stars by day 30', 'wins the Golden Gardener title.'],
  ];
  let y = 240;
  for (const [head, rest] of lines) {
    text(ctx, head, 370, y, 15, INK, 'bold');
    text(ctx, rest, 370, y + 20, 13, MUTED);
    y += 44;
  }
  text(ctx, 'Click anywhere to close', 640, 566, 12, MUTED, 'normal', 'center');
}
