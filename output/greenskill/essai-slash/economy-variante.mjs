// Fichier généré par preparer-variante.mjs : ne pas éditer.
export function getStarIncomeMultiplier(stars) {
  return 1 + stars * 0.1;
}

function combine(factors, method) {
  if (method === 'add') return Math.max(0, 1 + factors.reduce((sum, factor) => sum + factor - 1, 0));
  return factors.reduce((product, factor) => product * factor, 1);
}

function groups(entries, memberships) {
  const result = new Map();
  for (const entry of entries) {
    for (const id of memberships(entry)) {
      if (!result.has(id)) result.set(id, []);
      result.get(id).push(entry.id);
    }
  }
  return result;
}

function completedIds(groupsById, members) {
  return [...groupsById].filter(([, ids]) => ids.every(id => members.has(id))).map(([id]) => id);
}

function completed(groupsById, members) {
  return completedIds(groupsById, members).length;
}

export function createEconomy(catalogue, config) {
  const { income: i, inspection: p } = config;
  const { method, maxPeriodBonusesPerRoom, maxSequenceBonuses, maxCompletePeriodBonuses } = i.stacking;
  const period = entry => entry.period ? [entry.period] : [];
  const periods = groups(catalogue.entries, period);
  const sets = groups(catalogue.entries, entry => entry.sets);
  const sequences = groups(catalogue.entries, entry => entry.sequences);

  function measure(state, accessible) {
    const rooms = new Map();
    for (const { room, entry } of accessible) {
      if (!rooms.has(room)) rooms.set(room, []);
      rooms.get(room).push(entry);
    }
    let activeBonuses = 0;
    let subtotal = 0;
    // Le détail par salle et par bonus sert à l’écran des bonus ; il suit exactement le calcul du revenu.
    const roomDetails = [];
    for (const [room, entries] of rooms) {
      const byPeriod = groups(entries, period);
      const eligible = [...byPeriod]
        .filter(([, ids]) => ids.length >= i.samePeriodInRoom.minimumWorks)
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, maxPeriodBonusesPerRoom);
      const boosted = new Set(eligible.flatMap(([, ids]) => ids));
      const crowded = entries.length > i.crowdingInRoom.maximumWorksWithoutPenalty;
      if (i.samePeriodInRoom.factor > 1) activeBonuses += eligible.length;
      let roomTotal = 0;
      for (const entry of entries) {
        const factors = [];
        if (boosted.has(entry.id)) factors.push(i.samePeriodInRoom.factor);
        if (crowded) factors.push(i.crowdingInRoom.factor);
        roomTotal += i.defaultWorkPerSecond * combine(factors, method);
      }
      subtotal += roomTotal;
      roomDetails.push({
        room, works: entries.length, base: entries.length * i.defaultWorkPerSecond, total: roomTotal,
        periodBonuses: eligible.map(([id, ids]) => ({ period: id, works: ids.length, factor: i.samePeriodInRoom.factor })),
        crowding: crowded ? { works: entries.length, limit: i.crowdingInRoom.maximumWorksWithoutPenalty, factor: i.crowdingInRoom.factor } : null,
        missing: [...byPeriod].filter(([, ids]) => ids.length === i.samePeriodInRoom.minimumWorks - 1).map(([id]) => id)
      });
    }
    const displayed = new Set(accessible.map(({ entry }) => entry.id));
    const unlocked = new Set(state.unlocked);
    const doneSequences = completedIds(sequences, displayed).slice(0, maxSequenceBonuses);
    const donePeriods = completedIds(periods, unlocked).slice(0, maxCompletePeriodBonuses);
    const collectionBonuses = [
      ...doneSequences.map(id => ({ kind: 'sequence', id, factor: i.inventionSequence.factor })),
      ...donePeriods.map(id => ({ kind: 'period', id, factor: i.completePeriod.factor }))
    ];
    activeBonuses += collectionBonuses.filter(bonus => bonus.factor > 1).length;
    return {
      collectionBonuses,
      activeBonuses,
      distinctPeriods: groups(accessible.map(({ entry }) => entry), period).size,
      completeSets: completed(sets, unlocked),
      details: {
        samePeriodFactor: i.samePeriodInRoom.factor, completePeriodFactor: i.completePeriod.factor,
        samePeriodMinimum: i.samePeriodInRoom.minimumWorks, sequenceFactor: i.inventionSequence.factor,
        crowdingLimit: i.crowdingInRoom.maximumWorksWithoutPenalty, crowdingFactor: i.crowdingInRoom.factor,
        workPerSecond: i.defaultWorkPerSecond,
        method, rooms: roomDetails.sort((a, b) => a.room - b.room), subtotal, museumBonuses: null, multiplier: null,
        periodProgress: [...periods].map(([id, ids]) => ({ period: id, unlocked: ids.filter(x => unlocked.has(x)).length, total: ids.length })),
        sequenceCount: sequences.size
      }
    };
  }

  // Applique la note de Pingu : seuls les bonus du musée et le multiplicateur en dépendent.
  function withStars(measured, stars) {
    const { collectionBonuses, ...rest } = measured;
    const museumBonuses = [...collectionBonuses, { kind: 'stars', stars, factor: getStarIncomeMultiplier(stars) }];
    const multiplier = combine(museumBonuses.map(bonus => bonus.factor), method);
    return { rate: rest.details.subtotal * multiplier, ...rest,
      details: { ...rest.details, museumBonuses, multiplier } };
  }

  function evaluate(state, accessible) {
    return withStars(measure(state, accessible), state.report?.stars ?? 0);
  }

  function inspect(state, accessible, measured = measure(state, accessible)) {
    const { distinctPeriods, activeBonuses, completeSets } = measured;
    const ratio = (value, target) => Math.min(1, value / target);
    const parts = [
      { label: 'Diversité des œuvres', score: ratio(distinctPeriods, p.targetDistinctPeriods),
        comment: `${distinctPeriods} décennie(s) représentée(s) sur ${p.targetDistinctPeriods}.` },
      { label: 'Multiplicateurs actifs', score: ratio(activeBonuses, p.targetActiveMultipliers),
        comment: `${activeBonuses} bonus de collection sur ${p.targetActiveMultipliers}.` },
      { label: 'Nombre d’œuvres', score: ratio(accessible.length, p.targetAccessibleWorks),
        comment: `${accessible.length} œuvre(s) accessible(s) sur ${p.targetAccessibleWorks}.` },
      { label: 'Sets d’œuvres', score: ratio(completeSets, p.targetCompleteSets),
        comment: `${completeSets} set(s) complété(s) sur ${p.targetCompleteSets}.` },
      { label: 'Progression totale',
        score: (ratio(state.unlocked.length, catalogue.entries.length || 1) +
          ratio(state.purchasedTiles.length, p.targetPurchasedTiles)) / 2,
        comment: `${state.unlocked.length} œuvre(s) débloquée(s) et ${state.purchasedTiles.length} case(s) achetée(s).` }
    ];
    const stars = Math.round(parts.reduce((sum, { score }) => sum + score, 0) * 100) / 100;
    return { parts, stars };
  }

  return { evaluate, inspect, measure, withStars };
}

export function accrue(state, rate, now, interval, beforeMutation = false) {
  const clock = state.incomeClock;
  const due = clock.paidThrough + Math.max(0, Math.floor((now - clock.paidThrough) / interval)) * interval;
  if (due > clock.paidThrough) {
    const earned = clock.pending + rate * Math.max(0, due - clock.calculatedThrough) / 1000;
    const coins = Math.floor(earned + 1e-9);
    state.balance += coins;
    clock.pending = Math.max(0, earned - coins);
    clock.paidThrough = due;
    clock.calculatedThrough = Math.max(clock.calculatedThrough, due);
  }
  if (beforeMutation && now > clock.calculatedThrough) {
    clock.pending += rate * (now - clock.calculatedThrough) / 1000;
    clock.calculatedThrough = now;
  }
}
