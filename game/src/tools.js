// Tools: what the player's click does on a plot, and the shop that sells seeds,
// fertilizer and a better watering can. The tool in hand is the game's verb —
// everything the player does to the garden goes through here.
import {
  CROPS, CROP_ORDER, FERTILIZER_COST, CAN_UPGRADE_COST, WATER_PER_POUR,
} from './config.js';
import { plantSeed, waterPlot, hoePlot, harvestPlot, fertilizePlot } from './plants.js';

/**
 * Use the selected tool (or plant the selected seed) on a plot. Returns a short
 * report of what happened, for the message line and the sound to play.
 */
export function applyTool(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot) return { ok: false, message: '' };
  const tool = state.selectedTool;
  const seed = state.selectedSeed;

  // A seed in hand beats a tool: plant it, and spend one seed from the pouch.
  if (seed !== null) {
    if (plot.crop !== null) return { ok: false, message: 'Something already grows here.' };
    if (plot.weed) return { ok: false, message: 'Hoe the weeds first.' };
    if ((state.seeds[seed] ?? 0) <= 0) return { ok: false, message: `No ${CROPS[seed].name} seeds left — buy more in the shop.` };
    if (!plantSeed(plot, seed)) return { ok: false, message: 'Nothing to plant here.' };
    state.seeds[seed] -= 1;
    state.stats.planted += 1;
    return { ok: true, sound: 'plant', message: `Planted ${CROPS[seed].name}.` };
  }

  if (tool === 'can') {
    waterPlot(plot, WATER_PER_POUR);
    state.stats.watered += 1;
    if (state.canLevel === 2) {
      // The brass can soaks the neighbours too.
      for (const near of neighbours(plotIndex)) waterPlot(state.plots[near], WATER_PER_POUR);
    }
    return { ok: true, sound: 'water', message: state.canLevel === 2 ? 'Watered this plot and its neighbours.' : 'Watered the plot.' };
  }
  if (tool === 'hoe') {
    const cleared = hoePlot(plot);
    if (cleared === 'weed') return { ok: true, sound: 'hoe', message: 'Weeds cleared.' };
    if (cleared === 'pest') return { ok: true, sound: 'hoe', message: 'Aphids hoed away.' };
    if (cleared === 'dead') return { ok: true, sound: 'hoe', message: 'Dead plant dug out.' };
    return { ok: false, message: 'Nothing to hoe here.' };
  }
  if (tool === 'basket') {
    const cropId = plot.crop;
    const amount = harvestPlot(plot);
    if (amount === 0 || cropId === null) return { ok: false, message: 'Nothing ripe to pick here.' };
    state.basket[cropId] = (state.basket[cropId] ?? 0) + amount;
    state.stats.harvested += amount;
    return { ok: true, sound: 'harvest', message: `Picked ${amount}× ${CROPS[cropId].name}.` };
  }
  if (tool === 'fertilizer') {
    if ((state.fertilizer ?? 0) <= 0) return { ok: false, message: 'Out of fertilizer — buy more in the shop.' };
    if (!fertilizePlot(plot)) return { ok: false, message: 'Fertilizer only helps a growing plant.' };
    state.fertilizer -= 1;
    return { ok: true, sound: 'fertilize', message: 'Fed the plant a whole stage.' };
  }
  return { ok: false, message: '' };
}

/** The plot indexes around one plot (up, down, left, right), inside the bed. */
export function neighbours(plotIndex) {
  const cols = 8;
  const row = Math.floor(plotIndex / cols);
  const col = plotIndex % cols;
  const out = [];
  const tryAdd = (r, c) => {
    if (r >= 0 && r < 5 && c >= 0 && c < cols) out.push(r * cols + c);
  };
  tryAdd(row - 1, col);
  tryAdd(row + 1, col);
  tryAdd(row, col - 1);
  tryAdd(row, col + 1);
  return out;
}

/** Buy one packet of a seed, if the coins are there. */
export function buySeeds(state, cropId, count = 1) {
  const cost = CROPS[cropId].seedCost * count;
  if (state.coins < cost) return { ok: false, message: 'Not enough coins for that.' };
  state.coins -= cost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + count;
  return { ok: true, sound: 'buy', message: `Bought ${count}× ${CROPS[cropId].name} seeds.` };
}

/** Buy a bag of fertilizer, if the coins are there. */
export function buyFertilizer(state) {
  if (state.coins < FERTILIZER_COST) return { ok: false, message: 'Not enough coins for fertilizer.' };
  state.coins -= FERTILIZER_COST;
  state.fertilizer += 1;
  return { ok: true, sound: 'buy', message: 'Bought a bag of fertilizer.' };
}

/** Upgrade the tin can to a brass can that waters neighbours too. */
export function buyCanUpgrade(state) {
  if (state.canLevel === 2) return { ok: false, message: 'You already carry the brass can.' };
  if (state.coins < CAN_UPGRADE_COST) return { ok: false, message: 'Not enough coins for the brass can.' };
  state.coins -= CAN_UPGRADE_COST;
  state.canLevel = 2;
  return { ok: true, sound: 'buy', message: 'Brass can! It waters the neighbours too.' };
}

/** Sell everything in the basket at the stall price. */
export function sellBasket(state) {
  let earned = 0;
  let count = 0;
  for (const id of CROP_ORDER) {
    const amount = state.basket[id] ?? 0;
    if (amount > 0) {
      earned += amount * CROPS[id].sell;
      count += amount;
      state.basket[id] = 0;
    }
  }
  if (count === 0) return { ok: false, message: 'Your basket is empty — harvest something first.' };
  state.coins += earned;
  state.stats.sold += count;
  state.stats.earned += earned;
  return { ok: true, sound: 'sell', message: `Sold ${count} crops for ${earned} coins.` };
}
