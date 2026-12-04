// Test d’équivalence : la copie modifiée doit produire exactement la même vue économique
// (rate, baseRate, bonuses, evaluation) et le même état sauvegardé que le code du projet.
//   node equivalence.mjs
import assert from 'node:assert/strict';
import { createGame as gameVariante } from './game-variante.mjs';
import { catalogue, musee, progression, projet } from './commun.mjs';

const { createGame: gameProjet } = await import(new URL('src/game.js', projet));
const { openStore } = await import(new URL('src/store.js', projet));
const { loadBalance } = await import(new URL('src/game-config.js', projet));

const pick = v => ({ rate: v.rate, baseRate: v.baseRate, bonuses: v.bonuses, evaluation: v.evaluation,
  balance: v.state.balance, report: v.state.report ?? null, clock: v.state.incomeClock });

function scenario(createGame, salles, parSalle, balanceConfig, avecInspection) {
  const store = openStore(':memory:');
  const horloge = { t: 1_000_000 };
  const options = { ...progression, inspectionDelay: avecInspection ? { minSeconds: 30, maxSeconds: 60 } : null };
  const game = createGame({ catalogue, store, ...options, balanceConfig, now: () => horloge.t,
    random: () => 0.5, inspectionRandom: () => 0.3, blackjackRandom: () => 0.5 });
  const id = '00000000-0000-4000-8000-000000000000';
  const { purchasedTiles, placements, unlocked } = musee(salles, parSalle);
  game.read(id);
  store.update(id, progression.startingBalance, state => {
    state.purchasedTiles.push(...purchasedTiles);
    state.placements = placements;
    state.unlocked = unlocked;
  });
  const vues = [];
  for (let k = 0; k < 60; k++) {
    horloge.t += k % 3 === 0 ? 2500 : 5000;
    vues.push(pick(game.read(id)));
  }
  store.close();
  return vues;
}

const base = loadBalance();
const additive = structuredClone(base);
additive.income.stacking.method = 'add';
const sansBonus = structuredClone(base);
sansBonus.income.samePeriodInRoom.factor = 1;

let cas = 0;
for (const config of [base, additive, sansBonus]) {
  for (const [salles, parSalle] of [[1, 0], [1, 3], [1, 10], [2, 6], [3, 10]]) {
    for (const inspection of [false, true]) {
      assert.deepStrictEqual(
        scenario(gameVariante, salles, parSalle, config, inspection),
        scenario(gameProjet, salles, parSalle, config, inspection),
        `écart : salles=${salles}, œuvres/salle=${parSalle}, méthode=${config.income.stacking.method}, inspection=${inspection}`);
      cas++;
    }
  }
}
console.log(`Équivalence vérifiée sur ${cas} parties × 60 lectures.`);
