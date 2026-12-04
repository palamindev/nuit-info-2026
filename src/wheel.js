import { key, neighbors } from './grid.js';
import { weightedKey } from './game-config.js';

export const wheelLabels = {
  loseWork: 'Perte d’une œuvre', raiseZonePrice: 'Hausse du prix d’une zone',
  lowerZonePrice: 'Baisse du prix d’une zone', unlockSetWork: 'Œuvre d’un ensemble',
  freeSpin: 'Tour gratuit', freeChest: 'Coffre gratuit', doubleBalance: 'Solde doublé',
  incomeBoost: 'Bonus de revenu', incomePenalty: 'Malus de revenu',
  choosePeriodWork: 'Œuvre au choix', halveBalance: 'Solde divisé par deux',
  resetBalance: 'Solde remis à zéro'
};

const periodOf = ({ period, year }) => period ?? String(Math.floor(year / 10) * 10);
const pick = (items, random) => items[Math.floor(random() * items.length)];
const amount = value => Math.min(Number.MAX_SAFE_INTEGER, Math.floor(value));

export function wheelChoices(state, catalogue) {
  return catalogue.entries.filter(entry => periodOf(entry) === state.wheelPeriod &&
    !(state.unlocked ?? []).includes(entry.id));
}

function changeZone(state, zones, factor, random) {
  const first = pick([...zones.values()], random);
  if (!first) return false;
  const zone = [first];
  const ids = new Set([key(first)]);
  for (const cell of zone) {
    for (const next of neighbors(cell)) {
      const id = key(next);
      if (!zones.has(id) || ids.has(id)) continue;
      ids.add(id);
      zone.push(next);
    }
  }
  state.wheelPrices ??= {};
  for (const id of ids) {
    const multiplier = (state.wheelPrices[id] ?? 1) * factor;
    state.wheelPrices[id] = Math.max(Number.EPSILON, Math.min(Number.MAX_SAFE_INTEGER, multiplier));
  }
  return true;
}

export function spinWheel(state, current, casino, catalogue, random, time, openChest) {
  const free = (state.freeSpins ?? 0) > 0;
  const { spinPrice, events } = casino.wheel;
  if (state.balance === null || (!free && state.balance < spinPrice)) return false;
  if (free) state.freeSpins--;
  else state.balance -= spinPrice;
  const event = weightedKey(events, random);
  state.lastSpin = { ...applyWheelEvent(event, events[event], { state, current, casino, catalogue, random, time, openChest }), free };
  return true;
}

export function applyWheelEvent(event, options, { state, current, casino, catalogue, random, time, openChest }) {
  const result = { event, applied: true };
  const lockedWorks = () => catalogue.entries.filter(entry => !state.unlocked.includes(entry.id));
  switch (event) {
    case 'loseWork': {
      const work = pick(state.unlocked, random);
      if (!work) { result.applied = false; break; }
      state.unlocked = state.unlocked.filter(id => id !== work);
      state.placements = state.placements.filter(({ id }) => id !== work);
      result.work = work;
      break;
    }
    case 'raiseZonePrice':
    case 'lowerZonePrice':
      result.applied = changeZone(state, current.purchasable, options.factor, random);
      break;
    case 'unlockSetWork': {
      const available = lockedWorks();
      const sets = available.filter(entry => entry.sets.length > 0);
      const entry = pick(sets.length ? sets : available, random);
      if (!entry) { result.applied = false; break; }
      state.unlocked.push(entry.id);
      result.work = entry.id;
      break;
    }
    case 'freeSpin':
      state.freeSpins = amount((state.freeSpins ?? 0) + options.count);
      break;
    case 'freeChest':
      if (!catalogue.entries.length) { result.applied = false; break; }
      result.rarity = weightedKey(casino.chests.rarities, random);
      result.opening = openChest(result.rarity).id;
      break;
    case 'doubleBalance':
    case 'halveBalance':
      state.balance = amount(state.balance * options.factor);
      break;
    case 'resetBalance':
      state.balance = 0;
      break;
    case 'incomeBoost':
    case 'incomePenalty':
      state.wheelIncome = { factor: options.factor, until: time + options.durationSeconds * 1000 };
      break;
    case 'choosePeriodWork': {
      if (wheelChoices(state, catalogue).length) { result.applied = false; break; }
      const periods = [...new Set(lockedWorks().map(periodOf))];
      state.wheelPeriod = pick(periods, random) ?? null;
      result.applied = state.wheelPeriod !== null;
      break;
    }
  }
  return result;
}
