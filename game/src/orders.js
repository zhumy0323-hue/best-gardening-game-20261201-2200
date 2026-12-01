// Market orders: the stall at the garden gate asks for baskets of produce, and
// pays coins plus a star for a full delivery. Stars are the game's goal — five
// before the fair on day 30 makes you the Golden Gardener.
import { CROP_ORDER, CROPS, SEASONS } from './config.js';
import { pick, rollInt } from './random.js';

let orderCounter = 0;

/** One fresh order: two or three crops, sized to what a garden can grow. */
export function newOrder(rng, season) {
  orderCounter += 1;
  const inSeason = CROP_ORDER.filter((id) => CROPS[id].seasons.includes(season));
  const pool = inSeason.length > 0 ? inSeason : CROP_ORDER;
  const wanted = {};
  const kinds = Math.min(rng() < 0.6 ? 2 : 3, pool.length);
  const chosen = [];
  while (chosen.length < kinds) {
    const id = pick(rng, pool);
    if (!chosen.includes(id)) chosen.push(id);
  }
  let reward = 0;
  for (const id of chosen) {
    const amount = 2 + rollInt(rng, 3);
    wanted[id] = amount;
    reward += CROPS[id].sell * amount;
  }
  return {
    id: orderCounter,
    wanted,
    reward: Math.round(reward * 1.2),
    stars: chosen.length >= 3 ? 2 : 1,
    done: false,
  };
}

/** Three orders for the morning board, in season. */
export function morningOrders(rng, season) {
  return [newOrder(rng, season), newOrder(rng, season), newOrder(rng, season)];
}

/** Can the harvest basket fill this order right now? */
export function canDeliver(order, basket) {
  return Object.entries(order.wanted).every(([id, amount]) => (basket[id] ?? 0) >= amount);
}

/** Take the produce out of the basket for a delivery. */
export function takeDelivery(order, basket) {
  for (const [id, amount] of Object.entries(order.wanted)) {
    basket[id] = (basket[id] ?? 0) - amount;
  }
}

/** A short line describing an order, for the board. */
export function orderLine(order) {
  const parts = Object.entries(order.wanted).map(([id, amount]) => `${amount}× ${CROPS[id].name}`);
  return parts.join(' + ');
}

/** Which seasons are left, for the end-of-game summary. */
export function seasonsLeft(day) {
  return SEASONS.length - Math.ceil(day / 10);
}
