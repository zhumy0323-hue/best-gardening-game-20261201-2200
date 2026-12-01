// Screenshot scenes: deterministic garden states for the maker's screenshots.
// Each scene sets up a real game state — plants at staggered stages, a tool in
// hand, orders on the board — and lets the normal renderer draw it, so every
// screenshot is a frame the game itself can produce.
import { START_SEEDS } from './config.js';
import { plantSeed, waterPlot, overnightPlot } from './plants.js';
import { seasonOf } from './seasons.js';
import { morningOrders } from './orders.js';
import { makeRng } from './random.js';

/** Plant a whole row of one crop, then fast-forward it `days` of growth. */
function growRow(state, row, cropId, days, rng) {
  for (let col = 0; col < 8; col += 1) {
    const index = row * 8 + col;
    plantSeed(state.plots[index], cropId);
    waterPlot(state.plots[index], 100);
  }
  for (let d = 0; d < days; d += 1) {
    for (let col = 0; col < 8; col += 1) {
      overnightPlot(state.plots[row * 8 + col], seasonOf(state.day), 'sunny');
      waterPlot(state.plots[row * 8 + col], 100);
    }
  }
}

/** A single plot planted and grown, for a close-up crop. */
function growPlot(state, index, cropId, days) {
  plantSeed(state.plots[index], cropId);
  waterPlot(state.plots[index], 100);
  for (let d = 0; d < days; d += 1) {
    overnightPlot(state.plots[index], seasonOf(state.day), 'sunny');
    waterPlot(state.plots[index], 100);
  }
}

/**
 * Stage a scene on a fresh state: cover (a full summer garden mid-watering),
 * plant (a spring morning, first seeds going in), harvest (ripe rows and a
 * basket in hand), autumn (the pumpkin season in full colour). Unknown names
 * stage the cover.
 */
export function stageShot(name, state) {
  const rng = makeRng(20261202);
  state.screen = 'play';
  state.showHelp = false;
  state.message = 'Sunnyplot — plant, water, harvest, and fill the market orders.';
  if (name === 'plant') {
    state.day = 2;
    state.weather = 'sunny';
    state.coins = 30;
    state.stars = 0;
    state.seeds = { ...START_SEEDS, lettuce: 6, carrot: 4 };
    state.selectedSeed = 'lettuce';
    state.selectedTool = 'can';
    state.cursor = 2;
    growRow(state, 1, 'lettuce', 1, rng);
    growRow(state, 2, 'carrot', 1, rng);
    state.orders = morningOrders(rng, 'spring');
    state.forecast = ['sunny', 'rain', 'cloudy', 'sunny'];
    state.message = 'Spring, day 2 — the first seeds are in. Plant the empty row.';
    return;
  }
  if (name === 'harvest') {
    state.day = 18;
    state.weather = 'sunny';
    state.coins = 86;
    state.stars = 3;
    state.seeds = { lettuce: 2, carrot: 3, tomato: 4, strawberry: 2, sunflower: 1, pumpkin: 0 };
    state.basket = { tomato: 3, strawberry: 4, carrot: 2 };
    state.selectedSeed = null;
    state.selectedTool = 'basket';
    state.cursor = 18;
    growRow(state, 0, 'tomato', 3, rng);
    growRow(state, 1, 'strawberry', 4, rng);
    growRow(state, 2, 'carrot', 3, rng);
    growRow(state, 3, 'sunflower', 4, rng);
    growPlot(state, 33, 'sunflower', 4);
    state.orders = morningOrders(rng, 'summer');
    state.forecast = ['sunny', 'sunny', 'heatwave', 'cloudy'];
    state.message = 'Ripe tomatoes! Pick them with the basket, then deliver the order.';
    return;
  }
  if (name === 'autumn') {
    state.day = 26;
    state.weather = 'cloudy';
    state.coins = 142;
    state.stars = 4;
    state.seeds = { lettuce: 3, carrot: 2, tomato: 1, strawberry: 0, sunflower: 1, pumpkin: 3 };
    state.basket = { pumpkin: 1, lettuce: 4 };
    state.canLevel = 2;
    state.fertilizer = 2;
    state.selectedSeed = null;
    state.selectedTool = 'can';
    state.cursor = 26;
    state.waterFx = 0.6;
    growRow(state, 0, 'pumpkin', 5, rng);
    growRow(state, 1, 'lettuce', 2, rng);
    growRow(state, 2, 'carrot', 3, rng);
    growRow(state, 3, 'tomato', 3, rng);
    growRow(state, 4, 'sunflower', 4, rng);
    state.plots[10].weed = true;
    state.plots[22].pest = true;
    state.orders = morningOrders(rng, 'autumn');
    state.forecast = ['cloudy', 'rain', 'sunny', 'cloudy'];
    state.message = 'Autumn, day 26 — four stars. One more order and the fair is yours.';
    return;
  }
  // cover: summer, day 12, a garden at every stage with the can in hand.
  state.day = 12;
  state.weather = 'sunny';
  state.coins = 54;
  state.stars = 2;
  state.seeds = { lettuce: 3, carrot: 2, tomato: 3, strawberry: 2, sunflower: 1, pumpkin: 0 };
  state.basket = { lettuce: 2, carrot: 3 };
  state.selectedSeed = null;
  state.selectedTool = 'can';
  state.cursor = 10;
  state.waterFx = 0.7;
  growRow(state, 0, 'lettuce', 2, rng);
  growRow(state, 1, 'carrot', 3, rng);
  growRow(state, 2, 'tomato', 2, rng);
  growRow(state, 3, 'strawberry', 4, rng);
  growRow(state, 4, 'sunflower', 3, rng);
  state.plots[6].weed = true;
  state.plots[27].pest = true;
  state.orders = morningOrders(rng, 'summer');
  state.forecast = ['sunny', 'rain', 'sunny', 'cloudy'];
  state.message = 'Summer, day 12 — water the thirsty rows before the sun gets high.';
}
