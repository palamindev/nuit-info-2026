// Scénario GreenSkill sur le code du musée : un grand musée (25 cases achetées, 100 œuvres
// débloquées, autant d’œuvres posées que possible) puis 200 sondages /musee/etat
// (lecture de la partie et rendu du fragment), comme le fait chaque onglet ouvert toutes les 5 s.
// node .claude/skills/greenskill-analyser/scripts/banc.mjs tools/greenskill/scenario-musee.mjs
import { loadCatalogue } from '../../src/catalogue.js';
import { createGame } from '../../src/game.js';
import { museumStatus } from '../../src/museum-view.js';
import { openStore } from '../../src/store.js';

const polls = 200;

export function setup() {
  const catalogue = loadCatalogue();
  const store = openStore(':memory:');
  let time = Date.UTC(2026, 11, 4, 8);
  const game = createGame({
    catalogue, store, startingBalance: 1_000_000, tilePrice: 10, initialWork: true,
    now: () => time, random: () => 0.5, inspectionRandom: () => 0.5, blackjackRandom: () => 0.5
  });
  const id = '00000000-0000-4000-8000-000000000000';
  game.read(id);
  store.update(id, 1_000_000, state => { state.unlocked = catalogue.entries.map(entry => entry.id); });
  for (let y = 5; y < 10; y++) for (let x = 0; x < 5; x++) game.buy(id, { x, y });
  let placed = 0;
  for (const entry of catalogue.entries) {
    search: for (let y = 1; y < 10; y++) for (const x of [1, 3]) {
      if (game.place(id, entry.id, { x, y }) === 303) { placed++; break search; }
    }
  }
  return { game, store, id, placed, tick: () => { time += 1000; } };
}

export function run({ game, id, tick }) {
  let bytes = 0;
  for (let i = 0; i < polls; i++) {
    tick();
    bytes += museumStatus(game.read(id)).length;
  }
  return bytes;
}

export function teardown({ store }) {
  store.close();
}
