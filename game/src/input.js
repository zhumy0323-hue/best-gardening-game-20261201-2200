// Input: mouse and keyboard, translated into game actions. The canvas is the
// whole interface, so every click is routed through render.js's hit test, and
// every key is a shortcut for a toolbar or bed action.
import { BED } from './config.js';
import { hitTest } from './render.js';
import { unlockAudio } from './audio.js';

export const KEY_SEEDS = { Digit1: 'lettuce', Digit2: 'carrot', Digit3: 'tomato', Digit4: 'strawberry', Digit5: 'sunflower', Digit6: 'pumpkin' };
export const KEY_TOOLS = { KeyC: 'can', KeyH: 'hoe', KeyB: 'basket', KeyF: 'fertilizer' };

/**
 * Wire the canvas and the keyboard to the game's action handlers. `actions` is
 * the set of verbs main.js provides: applyAtCursor, moveCursor, selectSeed,
 * selectTool, endDay, deliverOrder, buySeed, buyFertilizer, buyCan, sellBasket,
 * dismissCard, toggleHelp, toggleMute.
 */
export function bindInput(canvas, actions) {
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = canvasPoint(event);
    actions.hover(x, y);
  });

  canvas.addEventListener('pointerdown', (event) => {
    unlockAudio();
    const state = actions.state();
    // On a card screen (title, game over, help) any click dismisses the card.
    if (state.screen !== 'play' || state.showHelp) {
      actions.dismissCard();
      return;
    }
    const { x, y } = canvasPoint(event);
    const hit = hitTest(actions.state(), x, y);
    if (hit.kind === 'plot') {
      actions.moveCursorTo(hit.index);
      actions.applyAtCursor();
    } else if (hit.kind === 'seed') {
      actions.selectSeed(hit.id);
    } else if (hit.kind === 'tool') {
      actions.selectTool(hit.id);
    } else if (hit.kind === 'endDay') {
      actions.endDay();
    } else if (hit.kind === 'deliver') {
      actions.deliverOrder(hit.orderId);
    } else if (hit.kind === 'buySeed') {
      actions.buySeed(hit.id);
    } else if (hit.kind === 'buyFertilizer') {
      actions.buyFertilizer();
    } else if (hit.kind === 'buyCan') {
      actions.buyCan();
    } else if (hit.kind === 'sell') {
      actions.sellBasket();
    } else if (hit.kind === 'mute') {
      actions.toggleMute();
    } else if (hit.kind === 'help') {
      actions.toggleHelp();
    } else {
      actions.dismissCard();
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const state = actions.state();
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      unlockAudio();
      actions.dismissCard();
      if (state.screen === 'play') actions.applyAtCursor();
      return;
    }
    if (state.screen !== 'play') return;
    const seed = KEY_SEEDS[event.code];
    if (seed) { actions.selectSeed(seed); return; }
    const tool = KEY_TOOLS[event.code];
    if (tool) { actions.selectTool(tool); return; }
    if (event.code === 'KeyN') { actions.endDay(); return; }
    if (event.code === 'KeyM') { actions.toggleMute(); return; }
    if (event.code === 'Escape') { actions.toggleHelp(); return; }
    const col = state.cursor % BED.cols;
    const row = Math.floor(state.cursor / BED.cols);
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') actions.moveCursorTo(row * BED.cols + Math.max(0, col - 1));
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') actions.moveCursorTo(row * BED.cols + Math.min(BED.cols - 1, col + 1));
    else if (event.code === 'ArrowUp' || event.code === 'KeyW') actions.moveCursorTo(Math.max(0, row - 1) * BED.cols + col);
    else if (event.code === 'ArrowDown' || event.code === 'KeyS') actions.moveCursorTo(Math.min(BED.rows - 1, row + 1) * BED.cols + col);
  });
}
