import { randomUUID } from 'node:crypto';
import { createEconomy, accrue } from './economy.js';
import { entrance, exhibitions, footprint, key, layout } from './grid.js';
import { loadBalance, loadCasino, loadEnquiry, loadPingu } from './game-config.js';
import { activeBlocks, attackActive, blockedCells, pinguAction } from './pingu.js';
import { applyWheelEvent, spinWheel, wheelChoices } from './wheel.js';
import { advanceBlackjack, createBlackjack, newOffer } from './blackjack.js';
import { activeAnomaly } from './enquiry.js';
import { startDate } from './clock.js';

export function createGame({
  catalogue, store, startingBalance = null, tileOffer, tilePrice = null, initialWork = false,
  inspectionDelay = null, now = Date.now, random = Math.random,
  inspectionRandom = Math.random, blackjackRandom = Math.random, balanceConfig, casinoConfig, enquiryConfig, pinguConfig
}) {
  const config = loadBalance(balanceConfig);
  const casino = loadCasino(casinoConfig);
  const enquiry = loadEnquiry(enquiryConfig);
  const raid = loadPingu(pinguConfig);
  const economy = createEconomy(catalogue, config);
  const interval = config.income.intervalSeconds * 1000;
  const automaticInspection = Boolean(inspectionDelay);
  const chestOffers = Object.fromEntries(Object.entries(casino.chests.shop).map(([rarity, price]) =>
    [rarity, { price, draws: casino.chests.rarities[rarity].workDraws }]));

  function nextInspection(time) {
    const { minSeconds, maxSeconds } = inspectionDelay;
    return time + (minSeconds + Math.floor(inspectionRandom() * (maxSeconds - minSeconds + 1))) * 1000;
  }

  function needsStartingBalance(state) {
    return state.balance === null && startingBalance !== null;
  }

  // La première invention est offerte directement, sans coffre à ouvrir.
  function needsStarterWork(state) {
    return initialWork && catalogue.entries.length > 0 && !state.starterChestGranted && !state.starterWorkGranted;
  }

  // Ouvre aussitôt un coffre : les œuvres tirées rejoignent la réserve, les doublons deviennent des pièces.
  // lastOpening porte un identifiant pour que l’écran ne joue l’animation qu’une fois.
  function openChest(state, rarity) {
    const works = [];
    let coins = 0;
    for (let draw = 0; draw < casino.chests.rarities[rarity].workDraws; draw++) {
      const entry = catalogue.entries[Math.floor(random() * catalogue.entries.length)];
      if (state.unlocked.includes(entry.id)) coins += casino.chests.duplicates.coinsPerDuplicate;
      else {
        state.unlocked.push(entry.id);
        works.push(entry.id);
      }
    }
    if (coins) state.balance = Math.min(Number.MAX_SAFE_INTEGER, (state.balance ?? 0) + coins);
    state.lastOpening = { id: randomUUID(), rarity, works, coins };
    return state.lastOpening;
  }

  function view(state, time) {
    const map = layout(state);
    const exhibition = exhibitions(map, state.placements ?? [], catalogue);
    const priceFor = cell => {
      if (!map.locked.has(key(cell))) return null;
      const base = tileOffer ? (key(cell) === key(tileOffer) ? tileOffer.price : null) : tilePrice;
      if (base === null) return null;
      return Math.min(Number.MAX_SAFE_INTEGER, Math.round(base * (state.wheelPrices?.[key(cell)] ?? 1)));
    };
    // La note de Pingu est recalculée en direct ; ses visites l’annoncent au joueur.
    const current = { ...state, unlocked: state.unlocked ?? [] };
    const evaluation = economy.inspect(current, exhibition.accessible);
    const { rate: baseRate, details: bonuses } = economy.evaluate(
      { ...current, report: { stars: evaluation.stars } }, exhibition.accessible);
    const incomeFactor = state.wheelIncome?.until > time ? state.wheelIncome.factor : 1;
    return { state, map, exhibition, rate: baseRate * incomeFactor, baseRate, incomeFactor, bonuses, evaluation,
      priceFor, automaticInspection, interval, chestOffers, enquiry, now: time,
      clock: { startedAt: state.clockStartedAt ?? time, startDate: state.clockStartDate ?? startDate(time), config: config.clock },
      anomaly: activeAnomaly(state, exhibition, time, enquiry),
      wheel: { ...casino.wheel, choices: wheelChoices(state, catalogue) }, blackjack: casino.blackjack,
      pingu: { config: raid, blocks: activeBlocks(state, time),
        attack: attackActive(state, time, raid) ? state.pinguAttack.token : null } };
  }

  function update(id, apply) {
    return store.update(id, startingBalance, state => {
      const time = now();
      if (needsStartingBalance(state)) {
        state.balance = startingBalance;
        state.incomeClock = null;
      }
      state.incomeClock ??= { paidThrough: time, calculatedThrough: time, pending: 0 };
      state.placements ??= [];
      state.unlocked ??= [];
      state.chests ??= [];
      // L’horloge du musée part du début de la partie (ou de la première lecture d’une ancienne sauvegarde).
      state.clockStartedAt ??= time;
      state.clockStartDate ??= startDate(state.clockStartedAt);
      if (enquiry && state.balance !== null) state.enquiryStartedAt ??= time;
      if (state.balance !== null) state.blackjack ??= createBlackjack(blackjackRandom);
      if (state.pinguBlocks) {
        state.pinguBlocks = activeBlocks(state, time);
        if (!state.pinguBlocks.length) delete state.pinguBlocks;
      }
      if (needsStarterWork(state)) {
        // Une ancienne sauvegarde a pu recevoir le coffre de départ avant l’ajout du drapeau.
        if (!state.chests.length && !state.lastOpening && !state.unlocked.length) {
          const entry = catalogue.entries[Math.floor(random() * catalogue.entries.length)];
          state.unlocked.push(entry.id);
          state.lastOpening = { id: randomUUID(), rarity: null, works: [entry.id], coins: 0 };
        }
        state.starterWorkGranted = true;
      }
      // Les coffres en attente des anciennes sauvegardes s’ouvrent d’eux-mêmes : il n’existe plus de menu des coffres.
      if (state.chests.length && catalogue.entries.length && state.balance !== null) {
        for (const { rarity } of state.chests.splice(0)) openChest(state, rarity);
      }
      const current = view(state, time);
      if (automaticInspection) {
        state.inspectionDueAt ??= nextInspection(time);
        if (time >= state.inspectionDueAt) {
          state.report = { ...economy.inspect(state, current.exhibition.accessible), performedAt: time };
          state.inspectionDueAt = nextInspection(time);
        }
      }
      if (state.balance !== null) {
        if (state.wheelIncome && time >= state.wheelIncome.until) {
          const { factor, until } = state.wheelIncome;
          accrue(state, current.baseRate * factor, until, interval, true);
          delete state.wheelIncome;
        }
        accrue(state, current.rate, time, interval, Boolean(apply));
      }
      return apply?.(state, current, time);
    });
  }

  function read(id) {
    const state = store.read(id, startingBalance);
    const time = now();
    if (state.incomeClock && state.clockStartDate && !needsStartingBalance(state) && !needsStarterWork(state) && !state.chests?.length &&
        (state.balance === null || state.blackjack && (!enquiry || state.enquiryStartedAt !== undefined)) &&
        (!state.wheelIncome || state.wheelIncome.until > time) &&
        (!automaticInspection || state.inspectionDueAt > time) &&
        (state.balance === null || time - state.incomeClock.paidThrough < interval)) {
      return view(state, time);
    }
    return view(update(id), time);
  }

  function buy(id, cell) {
    if (tileOffer && key(cell) !== key(tileOffer)) return 400;
    if (cell.y < entrance.y) return 400;
    return update(id, (state, current) => {
      const price = current.priceFor(cell);
      if (blockedCells(state, current.now).has(key(cell))) return false;
      if (price === null || state.balance === null || state.balance < price) return false;
      const next = { ...state, purchasedTiles: [...state.purchasedTiles, cell] };
      const { works, accessible } = exhibitions(layout(next), next.placements, catalogue);
      if (works.length !== accessible.length) return false;
      state.purchasedTiles.push(cell);
      state.balance -= price;
    }) ? 303 : 409;
  }

  function buyChest(id, rarity) {
    const price = Object.hasOwn(casino.chests.shop, rarity) ? casino.chests.shop[rarity] : null;
    if (price === null || !catalogue.entries.length) return 400;
    return update(id, state => {
      if (state.balance === null || state.balance < price) return false;
      state.balance -= price;
      openChest(state, rarity);
    }) ? 303 : 409;
  }

  function place(id, workId, anchor) {
    const entry = catalogue.byId.get(workId);
    if (!entry || !anchor) return 400;
    return update(id, (state, { map, now: time }) => {
      if (!state.unlocked.includes(workId)) return false;
      const blocked = blockedCells(state, time);
      const placements = state.placements.filter(work => work.id !== workId);
      const { occupied } = exhibitions(map, placements, catalogue);
      const room = map.roomByTile.get(key(anchor));
      if (room === undefined || footprint(entry, anchor).some(cell =>
        map.roomByTile.get(key(cell)) !== room || occupied.has(key(cell)) || blocked.has(key(cell)) ||
        key(cell) === key(entrance))) return false;
      placements.push({ id: workId, ...anchor });
      if (exhibitions(map, placements, catalogue).accessible.length !== placements.length) return false;
      state.placements = placements;
    }) ? 303 : 409;
  }

  function purchasable(current) {
    return new Map([...current.map.locked].filter(([, cell]) => current.priceFor(cell) !== null));
  }

  function spin(id) {
    return update(id, (state, current, time) => {
      return spinWheel(state, { purchasable: purchasable(current) }, casino, catalogue, random, time, rarity => openChest(state, rarity));
    }) ? 303 : 409;
  }

  function playBlackjack(id, action, token) {
    if (!['deal', 'hit', 'stand', 'reroll'].includes(action) || typeof token !== 'string') return 400;
    return update(id, (state, current, time) => {
      const table = state.blackjack;
      if (!table || table.token !== token) return false;
      if (action === 'reroll') {
        const { rerollPrice } = casino.blackjack;
        if (table.hand?.outcome === 'playing' || state.balance < rerollPrice) return false;
        table.offer = newOffer(blackjackRandom, table.offer);
        state.balance -= rerollPrice;
      } else {
        if (!advanceBlackjack(table, action, blackjackRandom)) return false;
        const { outcome } = table.hand;
        if (outcome === 'win' || outcome === 'loss') {
          const event = table.offer[outcome];
          table.hand.effect = applyWheelEvent(event, casino.wheel.events[event], {
            state, current: { purchasable: purchasable(current) }, casino, catalogue, random, time,
            openChest: rarity => openChest(state, rarity)
          });
        }
        // Chaque main terminée tire une nouvelle mise, différente de la précédente :
        // le joueur ne peut pas rejouer indéfiniment le même bonus contre le même malus.
        if (outcome !== 'playing') {
          table.hand.offer = table.offer;
          table.offer = newOffer(blackjackRandom, table.offer);
        }
      }
      table.token = randomUUID();
    }) ? 303 : 409;
  }

  function chooseWork(id, workId) {
    return update(id, (state, { wheel }) => {
      if (!wheel.choices.some(entry => entry.id === workId)) return false;
      state.unlocked.push(workId);
      delete state.wheelPeriod;
    }) ? 303 : 409;
  }

  function reportAnomaly(id, kind, slot) {
    return update(id, (state, { anomaly }) => {
      if (state.balance === null || !anomaly || anomaly.kind !== kind || anomaly.slot !== slot) return false;
      state.enquiryClaimed = slot;
      state.balance = Math.min(Number.MAX_SAFE_INTEGER, state.balance + enquiry.rewardCoins);
    }) ? 303 : 409;
  }

  // Mini-jeu de Pingu : démarrer l’attaque, encaisser un coup abouti ou l’arrêter.
  function pingu(id, action, token, target) {
    if (!['start', 'strike', 'stop'].includes(action)) return 400;
    return update(id, (state, current, time) =>
      pinguAction(state, { action, token, target }, { config: raid, catalogue, time })) ? 303 : 409;
  }

  // Recommence la partie : la sauvegarde est effacée, la prochaine lecture repart de zéro.
  function reset(id) {
    store.remove(id);
    return 303;
  }

  return { catalogue, read, buy, buyChest, place, spin, chooseWork, reportAnomaly, reset, playBlackjack, pingu };
}
