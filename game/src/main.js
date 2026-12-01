// Sunnyplot — the game itself. Holds the state, runs the animation loop, ends
// each day, and answers every action the input layer can name. The rules live
// in plants.js, seasons.js, orders.js and tools.js; this file only wires them
// into one playable whole.
import {
  BED, LAST_DAY, START_COINS, START_SEEDS, START_FERTILIZER,
  WEED_CHANCE, PEST_CHANCE, MAX_WEEDS_PER_DAY, MAX_PESTS_PER_DAY,
} from './config.js';
import { newBed, overnightPlot } from './plants.js';
import { seasonOf, rollForecast } from './seasons.js';
import { morningOrders, newOrder, canDeliver, takeDelivery } from './orders.js';
import {
  applyTool, buySeeds, buyFertilizer, buyCanUpgrade, sellBasket,
} from './tools.js';
import { drawScene, plotIndexAt } from './render.js';
import { bindInput } from './input.js';
import { playSound, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import { makeRng } from './random.js';

/** A fresh game, ready for the title card. */
export function newGame(seed = 20261201) {
  const rng = makeRng(seed);
  const season = seasonOf(1);
  const forecast = rollForecast(rng, season, 4);
  return {
    screen: 'title',
    showHelp: false,
    day: 1,
    weather: forecast[0],
    forecast: forecast.slice(1),
    coins: START_COINS,
    stars: 0,
    seeds: { ...START_SEEDS },
    basket: {},
    fertilizer: START_FERTILIZER,
    canLevel: 1,
    plots: newBed(),
    orders: morningOrders(rng, season),
    cursor: 19,
    selectedSeed: null,
    selectedTool: 'can',
    message: 'Welcome to Sunnyplot — pick a seed and plant your first row.',
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0 },
    waterFx: 0,
    rng,
  };
}

/** Roll the morning's weeds and aphids onto the bed, within the daily caps. */
function spawnTrouble(state) {
  let weeds = 0;
  let pests = 0;
  for (const plot of state.plots) {
    if (weeds < MAX_WEEDS_PER_DAY && !plot.weed && state.rng() < WEED_CHANCE) {
      plot.weed = true;
      weeds += 1;
    }
    if (pests < MAX_PESTS_PER_DAY && plot.crop !== null && !plot.pest && state.rng() < PEST_CHANCE) {
      plot.pest = true;
      pests += 1;
    }
  }
  return { weeds, pests };
}

/** End the day: the garden grows overnight, trouble arrives, the calendar turns. */
export function endDay(state) {
  if (state.screen !== 'play') return;
  for (const plot of state.plots) overnightPlot(plot, seasonOf(state.day), state.weather);
  const trouble = spawnTrouble(state);
  state.day += 1;
  if (state.day > LAST_DAY) {
    state.screen = 'over';
    state.message = state.stars >= 5
      ? 'The fair is over — you are the Golden Gardener!'
      : 'The fair is over. The garden keeps what you grew.';
    playSound('day');
    return;
  }
  const season = seasonOf(state.day);
  state.weather = state.forecast.shift() ?? 'sunny';
  state.forecast.push(rollForecast(state.rng, season, 1)[0]);
  // Done orders leave the board; fresh ones arrive to keep three on it.
  state.orders = state.orders.filter((order) => !order.done);
  while (state.orders.length < 3) state.orders.push(newOrder(state.rng, season));
  const rainNote = state.weather === 'rain' ? ' Rain waters the beds for free.' : '';
  state.message = `Day ${state.day} — ${seasonOf(state.day)} morning.${rainNote} ${trouble.weeds} new weeds, ${trouble.pests} aphid patches.`;
  playSound('day');
}

/** Deliver a market order from the basket, for coins and stars. */
export function deliverOrder(state, orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order || order.done) return;
  if (!canDeliver(order, state.basket)) {
    state.message = 'Not enough in the basket for that order yet.';
    playSound('error');
    return;
  }
  takeDelivery(order, state.basket);
  order.done = true;
  state.coins += order.reward;
  state.stars = Math.min(5, state.stars + order.stars);
  state.message = `Delivered! +${order.reward} coins, +${order.stars} star${order.stars > 1 ? 's' : ''}.`;
  playSound('star');
}

/** The actions input.js can call, each one updating state and the message line. */
export function makeActions(state) {
  const setMessage = (message) => { state.message = message; };
  return {
    state: () => state,
    hover(x, y) {
      const index = plotIndexAt(x, y);
      if (index >= 0 && state.screen === 'play') state.cursor = index;
    },
    moveCursorTo(index) {
      state.cursor = Math.max(0, Math.min(BED.cols * BED.rows - 1, index));
    },
    applyAtCursor() {
      if (state.screen !== 'play') return;
      const report = applyTool(state, state.cursor);
      if (report.ok) {
        if (report.sound) playSound(report.sound);
        if (report.message) setMessage(report.message);
        if (state.selectedTool === 'can') state.waterFx = 1;
      } else if (report.message) {
        setMessage(report.message);
        playSound('error');
      }
    },
    selectSeed(id) {
      state.selectedSeed = state.selectedSeed === id ? null : id;
      if (state.selectedSeed !== null) state.selectedTool = 'can';
      setMessage(state.selectedSeed === null
        ? 'Seed put away.'
        : `Holding ${id} seeds — click a plot to plant.`);
    },
    selectTool(id) {
      state.selectedSeed = null;
      state.selectedTool = id;
      setMessage(`Holding the ${id === 'can' ? 'watering can' : id}. Click a plot to use it.`);
    },
    endDay() { endDay(state); },
    deliverOrder(orderId) { deliverOrder(state, orderId); },
    buySeed(id) {
      const report = buySeeds(state, id);
      setMessage(report.message);
      playSound(report.ok ? 'buy' : 'error');
    },
    buyFertilizer() {
      const report = buyFertilizer(state);
      setMessage(report.message);
      playSound(report.ok ? 'buy' : 'error');
    },
    buyCan() {
      const report = buyCanUpgrade(state);
      setMessage(report.message);
      playSound(report.ok ? 'buy' : 'error');
    },
    sellBasket() {
      const report = sellBasket(state);
      setMessage(report.message);
      playSound(report.ok ? 'sell' : 'error');
    },
    dismissCard() {
      if (state.showHelp) { state.showHelp = false; return; }
      if (state.screen === 'title') {
        state.screen = 'play';
        setMessage('Pick a seed below, then click a plot to plant it.');
      } else if (state.screen === 'over') {
        Object.assign(state, newGame());
      }
    },
    toggleHelp() {
      state.showHelp = !state.showHelp;
    },
    toggleMute() {
      const muted = toggleMute();
      setMessage(muted ? 'Sound off.' : 'Sound on.');
    },
  };
}

/** Boot the game on a canvas. `?shot=<name>` stages a screenshot scene. */
export function boot(canvas) {
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number(params.get('seed') ?? 20261201);
  const state = newGame(Number.isFinite(seedParam) ? seedParam : 20261201);
  const shot = params.get('shot');
  if (shot !== null) {
    stageShot(shot, state);
  }
  const actions = makeActions(state);
  bindInput(canvas, actions);
  const ctx = canvas.getContext('2d');
  let start = null;
  function frame(now) {
    if (start === null) start = now;
    const time = (now - start) / 1000;
    if (state.waterFx > 0) state.waterFx = Math.max(0, state.waterFx - 0.02);
    drawScene(ctx, state, time);
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
  // Exposed for play-testing: the state the canvas is drawing.
  window.__sunnyplot = state;
  return state;
}

const canvas = document.getElementById('garden');
if (canvas) boot(canvas);
