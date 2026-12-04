// Scénario 2 : chemin réel d’un client, 120 sondages de /musee/etat (10 minutes à 5 s d’intervalle),
// via game.read() sur une base SQLite en mémoire. Inclut SQLite, la grille, la roue, l’enquête, etc.
// Le rendu HTML (museumStatus) n’est pas inclus : il ne dépend pas de la piste.
//   node banc.mjs sondage.mjs --runs 15 [--salles=1] [--variante]
import { partie, salles } from './commun.mjs';

export function setup() {
  return partie(salles);
}

export function run({ game, horloge }) {
  const id = '00000000-0000-4000-8000-000000000000';
  let v;
  for (let k = 0; k < 120; k++) {
    horloge.t += 5000;
    v = game.read(id);
  }
  // Empreinte : vue économique du dernier sondage (le solde grandit d’une série à l’autre).
  return { rate: v.rate, stars: v.evaluation.stars, bonuses: v.bonuses };
}
