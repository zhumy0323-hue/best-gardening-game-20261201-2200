// The season calendar: which day it is, which season that falls in, and the
// weather — today’s and the next three days’, so the player can plan watering
// around the rain.
import { DAYS_PER_SEASON, LAST_DAY, SEASONS, WEATHER_ORDER } from './config.js';
import { pick } from './random.js';

/** The season a day number (1-based) belongs to. */
export function seasonOf(day) {
  const index = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[index];
}

/** The day inside its season, 1-based. */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** The calendar: one entry per day of the game, each with its season. */
export function buildCalendar() {
  const days = [];
  for (let day = 1; day <= LAST_DAY; day += 1) {
    days.push({ day, season: seasonOf(day) });
  }
  return days;
}

/**
 * Roll the weather for the coming days. Rain is likelier in spring, heatwaves in
 * summer, and the forecast the player sees is exactly this list.
 */
export function rollForecast(rng, season, count) {
  const table = {
    spring: ['sunny', 'cloudy', 'rain', 'rain', 'cloudy', 'sunny'],
    summer: ['sunny', 'sunny', 'heatwave', 'cloudy', 'rain', 'sunny'],
    autumn: ['cloudy', 'sunny', 'rain', 'cloudy', 'sunny', 'rain'],
    winter: ['cloudy', 'cloudy', 'sunny', 'rain', 'cloudy', 'sunny'],
  };
  const bag = table[season] ?? table.spring;
  const out = [];
  for (let index = 0; index < count; index += 1) out.push(pick(rng, bag));
  return out;
}

/** A forecast entry is only ever one of the known weather kinds. */
export function isWeather(id) {
  return WEATHER_ORDER.includes(id);
}
