import { readFileSync } from 'node:fs';
import { defaultClock } from './clock.js';

const read = file => JSON.parse(readFileSync(new URL(`../config/${file}.json`, import.meta.url), 'utf8'));
const integer = (value, min = 1) => Number.isSafeInteger(value) && value >= min;
const factor = value => Number.isFinite(value) && value > 0;
const weight = value => Number.isFinite(value) && value >= 0;
const weights = values => {
  const total = values.reduce((sum, item) => sum + item?.weight, 0);
  return values.every(item => weight(item?.weight)) && Number.isFinite(total) && total > 0;
};

export function loadEnquiry(config = read('enquete')) {
  if (config === null) return null;
  const { firstDelaySeconds, spacingSeconds, durationSeconds, rewardCoins } = config ?? {};
  if (!integer(firstDelaySeconds, 0) || !integer(durationSeconds) || !integer(spacingSeconds, durationSeconds) ||
      !integer(rewardCoins)) throw new Error('Configuration de l’enquête invalide.');
  return config;
}

// Mini-jeu de Pingu : valeurs provisoires en attendant l’arbitrage H4 (cadence, blocage, zoom imposé).
export function loadPingu(config = read('pingu')) {
  const { walkSpeed, strikeSeconds, idleSeconds, blockSeconds, forcedZoom } = config ?? {};
  // Une attaque sans coup pendant idleSeconds est abandonnée : le délai doit couvrir un blocage et un coup.
  if (!integer(walkSpeed) || !integer(strikeSeconds) || !integer(blockSeconds) ||
      !integer(forcedZoom, 97) || !integer(idleSeconds, blockSeconds + strikeSeconds + 5)) {
    throw new Error('Configuration du mini-jeu de Pingu invalide.');
  }
  return config;
}

export function loadProgression(config = read('progression')) {
  const { startingBalance, tilePrice, initialWork, inspectionDelay } = config ?? {};
  if ((startingBalance !== null && !integer(startingBalance, 0)) ||
      (tilePrice !== null && !integer(tilePrice, 0)) ||
      typeof initialWork !== 'boolean' ||
      (inspectionDelay !== null && (!integer(inspectionDelay?.minSeconds) ||
        !integer(inspectionDelay.maxSeconds, inspectionDelay.minSeconds) ||
        inspectionDelay.maxSeconds > Math.floor(Number.MAX_SAFE_INTEGER / 1000))) ||
      (startingBalance === null && (initialWork || tilePrice !== null))) {
    throw new Error('Configuration de progression invalide.');
  }
  return { startingBalance, tilePrice, initialWork, inspectionDelay };
}

export function loadBalance(config = read('equilibrage')) {
  const { income: i, inspection: p } = config ?? {};
  if (!integer(i?.intervalSeconds) || !factor(i.defaultWorkPerSecond) ||
      !integer(i.samePeriodInRoom?.minimumWorks) || !factor(i.samePeriodInRoom.factor) ||
      !integer(i.crowdingInRoom?.maximumWorksWithoutPenalty, 0) || !factor(i.crowdingInRoom.factor) ||
      !factor(i.inventionSequence?.factor) || !factor(i.completePeriod?.factor) ||
      !['add', 'multiply'].includes(i.stacking?.method) ||
      !['maxPeriodBonusesPerRoom', 'maxSequenceBonuses', 'maxCompletePeriodBonuses']
        .every(key => integer(i.stacking[key], 0)) ||
      !['targetDistinctPeriods', 'targetActiveMultipliers', 'targetAccessibleWorks', 'targetCompleteSets', 'targetPurchasedTiles']
        .every(key => integer(p?.[key]))) {
    throw new Error('Configuration d’équilibrage invalide.');
  }
  const clock = { ...defaultClock, ...config.clock };
  if (!factor(clock.secondsPerGameHour) || !integer(clock.openingHour, 0) || !integer(clock.closingHour) ||
      clock.closingHour > 24 || clock.openingHour >= clock.closingHour) {
    throw new Error('Configuration de l’horloge du musée invalide.');
  }
  return { ...config, clock };
}

const rarities = ['commun', 'rare', 'legendaire'];
const events = {
  loseWork: () => true,
  raiseZonePrice: e => factor(e.factor) && e.factor >= 1,
  lowerZonePrice: e => factor(e.factor) && e.factor <= 1,
  unlockSetWork: () => true,
  freeSpin: e => integer(e.count),
  freeChest: () => true,
  doubleBalance: e => factor(e.factor) && e.factor >= 1,
  incomeBoost: e => factor(e.factor) && e.factor >= 1 && integer(e.durationSeconds),
  incomePenalty: e => factor(e.factor) && e.factor <= 1 && integer(e.durationSeconds),
  choosePeriodWork: () => true,
  halveBalance: e => factor(e.factor) && e.factor <= 1,
  resetBalance: () => true
};

function exactKeys(object, keys) {
  return object && Object.keys(object).length === keys.length &&
    keys.every(key => Object.hasOwn(object, key));
}

export function loadCasino(config = read('casino')) {
  const { chests, wheel, blackjack } = config ?? {};
  if (!exactKeys(chests?.rarities, rarities) || !weights(Object.values(chests.rarities)) ||
      !Object.values(chests.rarities).every(r => integer(r.workDraws)) ||
      !exactKeys(chests.shop, rarities) || !Object.values(chests.shop).every(price => integer(price, 0)) ||
      chests.duplicates?.policy !== 'convertToCoins' || !integer(chests.duplicates.coinsPerDuplicate, 0) ||
      !integer(blackjack?.rerollPrice) || !integer(wheel?.spinPrice) || !exactKeys(wheel.events, Object.keys(events)) ||
      !weights(Object.values(wheel.events)) ||
      !Object.entries(events).every(([key, check]) => check(wheel.events[key]))) {
    throw new Error('Configuration du casino invalide.');
  }
  return config;
}

export function weightedKey(options, random) {
  const entries = Object.entries(options);
  const total = entries.reduce((sum, [, item]) => sum + item.weight, 0);
  let draw = random() * total;
  for (const [id, { weight }] of entries) {
    if (draw < weight) return id;
    draw -= weight;
  }
  return entries.findLast(([, item]) => item.weight > 0)[0];
}
