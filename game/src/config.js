// Sunnyplot — a pocket garden game. Static numbers, crop definitions, seasons and
// layout: one place for every value the other modules read, so tuning never means
// hunting through drawing or input code.
export const VIEW = { width: 1280, height: 800 };

// The garden bed: 8 columns by 5 rows of soil plots.
export const BED = { cols: 8, rows: 5, x: 24, y: 96, tile: 96, gap: 6 };
export const BED_WIDTH = BED.cols * BED.tile + (BED.cols - 1) * BED.gap;
export const BED_HEIGHT = BED.rows * BED.tile + (BED.rows - 1) * BED.gap;

// Growth stages, in order. A crop is ripe at the last stage.
export const STAGES = ['seed', 'sprout', 'growing', 'mature', 'ripe'];
export const STAGE_NAMES = { seed: 'Seed', sprout: 'Sprout', growing: 'Growing', mature: 'Mature', ripe: 'Ripe!' };

// Every crop: how many days it takes, what a harvest gives, what its seed costs,
// which seasons love it, and the colours its drawing uses.
export const CROPS = {
  lettuce: {
    name: 'Lettuce', days: 2, yield: 2, sell: 4, seedCost: 2,
    seasons: ['spring', 'autumn'], leaf: '#7fb069', ripeLeaf: '#a7c957', fruit: '#b7e4a3',
    blurb: 'Quick and leafy. Loves cool spring and autumn beds.',
  },
  carrot: {
    name: 'Carrot', days: 3, yield: 3, sell: 6, seedCost: 3,
    seasons: ['spring', 'summer'], leaf: '#588157', ripeLeaf: '#6a994e', fruit: '#e07a2f',
    blurb: 'Orange roots, three days in warm soil.',
  },
  tomato: {
    name: 'Tomato', days: 3, yield: 3, sell: 8, seedCost: 4,
    seasons: ['summer'], leaf: '#386641', ripeLeaf: '#588157', fruit: '#d64541',
    blurb: 'Summer’s star. Thirsty, but pays for the water.',
  },
  strawberry: {
    name: 'Strawberry', days: 4, yield: 4, sell: 7, seedCost: 6,
    seasons: ['spring', 'summer'], leaf: '#2d6a4f', ripeLeaf: '#40916c', fruit: '#e63956',
    blurb: 'Four berries a plant, sweet through spring and summer.',
  },
  sunflower: {
    name: 'Sunflower', days: 4, yield: 1, sell: 12, seedCost: 5,
    seasons: ['summer'], leaf: '#606c38', ripeLeaf: '#758e4f', fruit: '#f4a900',
    blurb: 'One tall bloom, worth a dozen lettuces.',
  },
  pumpkin: {
    name: 'Pumpkin', days: 5, yield: 1, sell: 20, seedCost: 8,
    seasons: ['autumn'], leaf: '#405c2e', ripeLeaf: '#4c7a3f', fruit: '#e8833a',
    blurb: 'Autumn’s prize. Slow, huge, and worth the wait.',
  },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'tomato', 'strawberry', 'sunflower', 'pumpkin'];

// Tools the player carries. The can and the hoe never run out; fertilizer is a
// consumable bought in the shop.
export const TOOLS = {
  can: { name: 'Watering Can', key: 'C', blurb: 'Waters a plot. Soil holds the water till tomorrow.' },
  hoe: { name: 'Hoe', key: 'H', blurb: 'Clears weeds and aphids, digs out dead plants.' },
  basket: { name: 'Harvest Basket', key: 'B', blurb: 'Picks ripe crops into your basket.' },
  fertilizer: { name: 'Fertilizer', key: 'F', blurb: 'Feeds a plant one whole growth stage at once.' },
};
export const TOOL_ORDER = ['can', 'hoe', 'basket', 'fertilizer'];

// The year is four seasons of ten days. Day 30 ends the game: the market fair
// judges your garden on the stars you earned.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_NAMES = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
export const DAYS_PER_SEASON = 10;
export const LAST_DAY = 30;
export const STARS_TO_WIN = 5;

// Weather: what the sky does, how thirsty the soil gets, and whether rain waters
// the beds for free.
export const WEATHER = {
  sunny: { label: 'Sunny', drain: 30, rain: false },
  cloudy: { label: 'Cloudy', drain: 22, rain: false },
  rain: { label: 'Rain', drain: 0, rain: true },
  heatwave: { label: 'Heatwave', drain: 45, rain: false },
};
export const WEATHER_ORDER = ['sunny', 'cloudy', 'rain', 'heatwave'];

// Economy and starting stock.
export const START_COINS = 30;
export const START_SEEDS = { lettuce: 4, carrot: 3, tomato: 2, strawberry: 0, sunflower: 0, pumpkin: 0 };
export const START_FERTILIZER = 1;
export const FERTILIZER_COST = 5;
export const CAN_UPGRADE_COST = 40;

// A day's chances, rolled once per morning.
export const WEED_CHANCE = 0.10;
export const PEST_CHANCE = 0.08;
export const MAX_WEEDS_PER_DAY = 4;
export const MAX_PESTS_PER_DAY = 3;

// Water thresholds a plot cares about.
export const WATER_FULL = 100;
export const WATER_THIRSTY = 30;
export const WATER_PER_POUR = 60;
export const WILT_DAYS_TO_DIE = 2;

// Where the interface lives on the 1280x800 canvas. render.js draws here and
// input.js reads clicks here, so both import these numbers from this one place.
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 60 },
  calendar: { x: 24, y: 66, w: 1232, h: 26 },
  garden: { x: BED.x, y: 104, w: BED_WIDTH, h: BED_HEIGHT },
  panel: { x: 862, y: 104, w: 394, h: 516 },
  toolbar: { x: 24, y: 632, w: 1232, h: 116 },
  message: { x: 24, y: 758, w: 1232, h: 30 },
};

// Seed and tool slots inside the toolbar, left to right.
export const TOOLBAR = {
  seedSlot: { w: 104, h: 88, gap: 8 },
  toolSlot: { w: 104, h: 88, gap: 8 },
  endDay: { w: 150, h: 88 },
};
