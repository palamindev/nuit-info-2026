// Contrôle du musée de test : revenu, note, salles, inspections. node controle.mjs
import { partie } from './commun.mjs';

for (const salles of [1, 3]) {
  const { game, horloge, id } = partie(salles);
  let v;
  for (let k = 0; k < 100; k++) { horloge.t += 5000; v = game.read(id); }
  console.log({ salles, accessible: v.exhibition.accessible.length, rooms: v.bonuses.rooms.length, rate: v.rate,
    stars: v.evaluation.stars, report: v.state.report?.stars, multiplier: v.bonuses.multiplier, balance: v.state.balance });
}
