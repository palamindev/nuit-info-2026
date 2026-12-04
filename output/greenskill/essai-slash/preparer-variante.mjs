// Génère, hors du projet, une copie de src/economy.js et src/game.js avec la piste appliquée :
// evaluate() n’est exécuté qu’une fois par view(), la note de Pingu ne recalcule que les bonus du musée.
// Les fichiers du projet ne sont pas modifiés. Chaque remplacement doit trouver son texte, sinon arrêt.
//   node preparer-variante.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { src } from './commun.mjs';

const here = new URL('./', import.meta.url);

function patch(text, replacements, label) {
  for (const [from, to] of replacements) {
    if (text.split(from).length !== 2) throw new Error(`${label} : texte introuvable ou ambigu :\n${from}`);
    text = text.replace(from, () => to);
  }
  return text;
}

// economy : evaluate() = measure() (tout sauf les étoiles) + withStars() (bonus du musée, multiplicateur, revenu).
const economy = patch(readFileSync(new URL('economy.js', src), 'utf8'), [
  ['  function evaluate(state, accessible) {', '  function measure(state, accessible) {'],
  [`    const stars = state.report?.stars ?? 0;
    const museumBonuses = [
      ...doneSequences.map(id => ({ kind: 'sequence', id, factor: i.inventionSequence.factor })),
      ...donePeriods.map(id => ({ kind: 'period', id, factor: i.completePeriod.factor })),
      { kind: 'stars', stars, factor: getStarIncomeMultiplier(stars) }
    ];
    const factors = museumBonuses.map(bonus => bonus.factor);
    activeBonuses += museumBonuses.filter(bonus => bonus.kind !== 'stars' && bonus.factor > 1).length;
    const multiplier = combine(factors, method);
    return {
      rate: subtotal * multiplier,
      activeBonuses,`, `    const collectionBonuses = [
      ...doneSequences.map(id => ({ kind: 'sequence', id, factor: i.inventionSequence.factor })),
      ...donePeriods.map(id => ({ kind: 'period', id, factor: i.completePeriod.factor }))
    ];
    activeBonuses += collectionBonuses.filter(bonus => bonus.factor > 1).length;
    return {
      collectionBonuses,
      activeBonuses,`],
  ['        method, rooms: roomDetails.sort((a, b) => a.room - b.room), subtotal, museumBonuses, multiplier,',
   '        method, rooms: roomDetails.sort((a, b) => a.room - b.room), subtotal, museumBonuses: null, multiplier: null,'],
  [`  function inspect(state, accessible) {
    const { distinctPeriods, activeBonuses, completeSets } = evaluate(state, accessible);`,
  `  // Applique la note de Pingu : seuls les bonus du musée et le multiplicateur en dépendent.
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
    const { distinctPeriods, activeBonuses, completeSets } = measured;`],
  ['  return { evaluate, inspect };', '  return { evaluate, inspect, measure, withStars };']
], 'economy.js');

// game : view() mesure une fois, puis applique la note.
const imports = ['grid', 'game-config', 'wheel', 'blackjack', 'enquiry', 'clock'];
const game = patch(readFileSync(new URL('game.js', src), 'utf8'), [
  ["from './economy.js';", "from './economy-variante.mjs';"],
  ...imports.map(name => [`from './${name}.js';`, `from '${new URL(`${name}.js`, src).href}';`]),
  [`    const evaluation = economy.inspect(current, exhibition.accessible);
    const { rate: baseRate, details: bonuses } = economy.evaluate(
      { ...current, report: { stars: evaluation.stars } }, exhibition.accessible);`,
  `    const measured = economy.measure(current, exhibition.accessible);
    const evaluation = economy.inspect(current, exhibition.accessible, measured);
    const { rate: baseRate, details: bonuses } = economy.withStars(measured, evaluation.stars);`]
], 'game.js');

writeFileSync(new URL('economy-variante.mjs', here), `// Fichier généré par preparer-variante.mjs : ne pas éditer.\n${economy}`);
writeFileSync(new URL('game-variante.mjs', here), `// Fichier généré par preparer-variante.mjs : ne pas éditer.\n${game}`);
console.log('Variante générée : economy-variante.mjs, game-variante.mjs');
