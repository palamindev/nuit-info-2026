// Scénario 1 : la partie « économie » de view() seule, répétée 1000 fois sur un musée fixe.
// Avant : inspect() (= evaluate complet) puis evaluate() ; après (--variante) : measure() une fois.
//   node banc.mjs economie-view.mjs --runs 15 [--salles=1] [--variante]
import { catalogue, createEconomy, exhibitions, layout, musee, salles, variante } from './commun.mjs';
import { loadBalance } from 'file:///C:/Users/yanng/Documents/Code/NuitInfo/src/game-config.js';

export function setup() {
  const state = musee(salles);
  const { accessible } = exhibitions(layout(state), state.placements, catalogue);
  const economy = createEconomy(catalogue, loadBalance());
  return { economy, current: state, accessible };
}

export function run({ economy, current, accessible }) {
  let out;
  for (let k = 0; k < 1000; k++) {
    if (variante) {
      const measured = economy.measure(current, accessible);
      const evaluation = economy.inspect(current, accessible, measured);
      const { rate, details } = economy.withStars(measured, evaluation.stars);
      out = { evaluation, rate, details };
    } else {
      const evaluation = economy.inspect(current, accessible);
      const { rate, details } = economy.evaluate({ ...current, report: { stars: evaluation.stars } }, accessible);
      out = { evaluation, rate, details };
    }
  }
  return out;
}
