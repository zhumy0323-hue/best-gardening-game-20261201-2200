// Plants and plots: what lives in a soil plot, how it grows overnight, and what
// happens when it goes thirsty, weedy or buggy. No drawing here — render.js owns
// that; this module only moves the numbers.
import {
  BED, CROPS, STAGES, WATER_FULL, WATER_THIRSTY, WATER_PER_POUR,
  WILT_DAYS_TO_DIE, WEATHER,
} from './config.js';

/** A fresh, empty soil plot. */
export function emptyPlot() {
  return {
    crop: null, stage: 0, growth: 0, water: 40,
    weed: false, pest: false, wilted: false, wiltDays: 0, fertilized: false,
  };
}

/** The whole bed: rows of empty plots. */
export function newBed() {
  const plots = [];
  for (let index = 0; index < BED.cols * BED.rows; index += 1) plots.push(emptyPlot());
  return plots;
}

/** How fast a crop grows in a season: 1 in a season it loves, half out of it. */
export function seasonFactor(cropId, season) {
  const crop = CROPS[cropId];
  if (season === 'winter') return 0.25;
  return crop.seasons.includes(season) ? 1 : 0.5;
}

/** Plant a seed in an empty plot. Returns true when a seed was planted. */
export function plantSeed(plot, cropId) {
  if (plot.crop !== null || plot.weed) return false;
  plot.crop = cropId;
  plot.stage = 0;
  plot.growth = 0;
  plot.wilted = false;
  plot.wiltDays = 0;
  plot.fertilized = false;
  return true;
}

/** Pour water on a plot; the soil holds at most a full soak. */
export function waterPlot(plot, amount = WATER_PER_POUR) {
  plot.water = Math.min(WATER_FULL, plot.water + amount);
  if (plot.water >= WATER_THIRSTY && plot.wilted) {
    plot.wilted = false;
    plot.wiltDays = 0;
  }
  return true;
}

/** Hoe a plot: weeds and aphids go, a dead plant is dug out, the soil stays. */
export function hoePlot(plot) {
  if (plot.weed) { plot.weed = false; return 'weed'; }
  if (plot.pest) { plot.pest = false; return 'pest'; }
  if (plot.crop !== null && plot.wiltDays >= WILT_DAYS_TO_DIE) {
    plot.crop = null; plot.stage = 0; plot.growth = 0;
    plot.wilted = false; plot.wiltDays = 0;
    return 'dead';
  }
  return null;
}

/** Pick a ripe crop. Returns how many fruits went into the basket. */
export function harvestPlot(plot) {
  if (plot.crop === null || STAGES[plot.stage] !== 'ripe') return 0;
  const crop = CROPS[plot.crop];
  let amount = crop.yield;
  if (plot.pest) amount = Math.max(1, amount - 1);
  plot.crop = null;
  plot.stage = 0;
  plot.growth = 0;
  plot.pest = false;
  plot.wilted = false;
  plot.wiltDays = 0;
  plot.fertilized = false;
  plot.water = Math.max(0, plot.water - 10);
  return amount;
}

/** Feed a plant one whole growth stage at once. */
export function fertilizePlot(plot) {
  if (plot.crop === null || STAGES[plot.stage] === 'ripe') return false;
  plot.stage = Math.min(STAGES.length - 1, plot.stage + 1);
  plot.growth = 0;
  plot.fertilized = true;
  return true;
}

/**
 * One night passes for a plot. Water drains by the day's weather, rain soaks the
 * soil instead; a watered plant grows a day's worth, a thirsty one wilts, and a
 * wilted plant left dry for two days dies.
 */
export function overnightPlot(plot, season, weatherId) {
  const weather = WEATHER[weatherId];
  if (weather.rain) {
    plot.water = WATER_FULL;
  } else {
    plot.water = Math.max(0, plot.water - weather.drain);
  }
  if (plot.crop === null) return;
  if (plot.weed) return; // weeds choke the plant: no growth while they stand
  const ripe = STAGES[plot.stage] === 'ripe';
  if (plot.water < WATER_THIRSTY) {
    plot.wilted = true;
    plot.wiltDays += 1;
    if (plot.wiltDays >= WILT_DAYS_TO_DIE) return; // dead by morning
    return;
  }
  plot.wilted = false;
  plot.wiltDays = 0;
  if (ripe) return;
  const crop = CROPS[plot.crop];
  // A crop crosses all four stage gaps in its listed days, faster in season.
  const step = ((STAGES.length - 1) / crop.days) * seasonFactor(plot.crop, season);
  plot.growth += step;
  // The epsilon keeps a crop that has grown exactly its listed days from
  // stopping one hair short of ripe on floating-point rounding.
  while (plot.growth >= 1 - 1e-9 && plot.stage < STAGES.length - 1) {
    plot.growth -= 1;
    plot.stage += 1;
  }
  if (plot.stage === STAGES.length - 1) plot.growth = 0;
}

/** What a plot needs, in plain words, for the tooltip under the cursor. */
export function plotStatus(plot) {
  if (plot.crop === null) {
    if (plot.weed) return 'Weedy soil — hoe it clear.';
    return 'Empty soil — plant a seed.';
  }
  const crop = CROPS[plot.crop];
  if (plot.wiltDays >= WILT_DAYS_TO_DIE) return `${crop.name} has died — hoe it out.`;
  if (plot.pest) return `${crop.name} has aphids! Hoe them off before harvest.`;
  if (plot.weed) return `${crop.name} is choked by weeds — hoe them.`;
  if (STAGES[plot.stage] === 'ripe') return `${crop.name} is ripe — harvest it!`;
  if (plot.wilted) return `${crop.name} is wilting — water it now.`;
  if (plot.water < WATER_THIRSTY) return `${crop.name} is thirsty — water it.`;
  return `${crop.name} · ${STAGES[plot.stage]} · growing well.`;
}
