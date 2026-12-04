// Outils partagés des scénarios : chemins du projet et construction d’un musée représentatif.
import { variante } from './options.mjs';
export { salles, variante } from './options.mjs';

export const projet = new URL('file:///C:/Users/yanng/Documents/Code/NuitInfo/');
export const src = new URL('src/', projet);

const { loadCatalogue } = await import(new URL('catalogue.js', src));
const { loadProgression } = await import(new URL('game-config.js', src));
const { exhibitions, layout } = await import(new URL('grid.js', src));
const { openStore } = await import(new URL('store.js', src));
export { exhibitions, layout };

export const catalogue = loadCatalogue();
export const progression = loadProgression();

// Version du jeu : le code du projet, ou la copie générée avec la piste (--variante).
export const { createGame } = await import(variante ? new URL('./game-variante.mjs', import.meta.url) : new URL('game.js', src));
export const { createEconomy } = await import(variante ? new URL('./economy-variante.mjs', import.meta.url) : new URL('economy.js', src));

// Musée de fin de partie : salles 5×5 reliées par des couloirs verticaux de 2 cases (x = 2..3),
// œuvres le long des murs (x = 0 et x = 4) pour que toutes restent accessibles.
// salles = 1 : partie en cours (salle de départ seule) ; salles = 3 : fin de partie, 30 œuvres.
export function musee(salles, oeuvresParSalle = 10) {
  const purchasedTiles = [];
  for (let s = 1; s < salles; s++) {
    const y0 = s * 7;
    for (const y of [y0 - 2, y0 - 1]) for (const x of [2, 3]) purchasedTiles.push({ x, y });
    for (let y = y0; y < y0 + 5; y++) for (let x = 0; x < 5; x++) purchasedTiles.push({ x, y });
  }
  const placements = [];
  let n = 0;
  for (let s = 0; s < salles; s++) {
    const cases = [];
    for (let y = s * 7; y < s * 7 + 5; y++) for (const x of [0, 4]) cases.push({ x, y });
    for (const cell of cases.slice(0, oeuvresParSalle)) {
      // Œuvres réparties sur les cinq périodes du catalogue, avec des doublons de période par salle.
      placements.push({ id: catalogue.entries[(n * 7) % catalogue.entries.length].id, ...cell });
      n++;
    }
  }
  const unlocked = [...new Set([...placements.map(p => p.id), ...catalogue.entries.slice(0, 20).map(e => e.id)])];
  return { initialSize: 5, purchasedTiles, placements, unlocked };
}

// Partie complète en base mémoire, dans l’état musee(salles), horloge pilotée par le scénario.
export function partie(salles, oeuvresParSalle) {
  const store = openStore(':memory:');
  const horloge = { t: 1_000_000 };
  const game = createGame({
    catalogue, store, ...progression, now: () => horloge.t,
    random: () => 0.5, inspectionRandom: () => 0.5, blackjackRandom: () => 0.5
  });
  const id = '00000000-0000-4000-8000-000000000000';
  const { purchasedTiles, placements, unlocked } = musee(salles, oeuvresParSalle);
  game.read(id);
  store.update(id, progression.startingBalance, state => {
    state.purchasedTiles.push(...purchasedTiles);
    state.placements = placements;
    state.unlocked = unlocked;
  });
  const vue = game.read(id);
  if (vue.exhibition.accessible.length !== placements.length) throw new Error('Musée de test invalide : œuvres inaccessibles.');
  return { game, store, horloge, id };
}
