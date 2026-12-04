// Contrôle d’équivalence : version d’origine (slugify.avant.js) contre slugify.js modifié.
// node equivalence.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const depot = 'C:/Users/yanng/AppData/Local/Temp/claude/s/247085258164/scratchpad/oss/slugify';
const avant = require('./slugify.avant.js');
const apres = require(depot + '/slugify.js');

const charmap = Object.keys(JSON.parse(readFileSync(depot + '/config/charmap.json', 'utf8')));
const locales = JSON.parse(readFileSync(depot + '/config/locales.json', 'utf8'));
const alphabet = [
  ...charmap, ...Object.values(locales).flatMap(Object.keys),
  ...'abcXYZ019 \t\n  -_.,;:!?*+~()\'"@#/\\[]{}<>$%&|^`=',
  'e\u0301', 'A\u030A', '😀', '\uD83D', '\uDE00', '\u0000', 'ﬁ', 'Ⅻ', '中文', '日本'
];

let s = 12345;
const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const pick = a => a[Math.floor(rnd() * a.length)];

const entrees = ['', ' ', '   ', '-', '--a--', 'and & and', ' foo bar ', 'ab ab', 'aab', 'o_o'];
for (let i = 0; i < 20000; i++) {
  let t = '';
  const n = Math.floor(rnd() * 40);
  for (let j = 0; j < n; j++) t += pick(alphabet);
  entrees.push(t);
}

const optionsListe = [
  undefined, null, {}, '_', '', 'and', ' ', '--',
  { lower: true }, { strict: true }, { lower: true, strict: true }, { trim: false },
  { replacement: '_', trim: false }, { replacement: '' }, { replacement: 'dollar' },
  { remove: /[*+~.()'"!:@]/g }, { remove: /a/ }, { remove: /ab/g }, { remove: 'o' },
  { remove: /[^a]/y }, { remove: null }, { remove: '' }, { remove: /(?:)/g },
  ...Object.keys(locales).map(locale => ({ locale })), { locale: 'xx' },
  { locale: 'de', lower: true, strict: true, replacement: '_' }
];

// Une regex /g ou /y garde un état (lastIndex) : chaque appel reçoit sa propre copie.
const copie = o => (o && o.remove instanceof RegExp) ? { ...o, remove: new RegExp(o.remove) } : o;
const appel = (f, e, o) => {
  try { return 'ok:' + f(e, copie(o)); } catch (err) { return 'err:' + err.message; }
};

let comparaisons = 0, ecarts = 0;
for (const o of optionsListe) {
  for (const e of entrees) {
    comparaisons++;
    const a = appel(avant, e, o), b = appel(apres, e, o);
    if (a !== b && ecarts++ < 10) console.log('ÉCART', JSON.stringify(e), o, a, b);
  }
}
for (const bad of [undefined, null, 1, {}, []]) {
  comparaisons++;
  if (appel(avant, bad) !== appel(apres, bad)) { ecarts++; console.log('ÉCART erreur', bad); }
}
// extend() modifie la table partagée : vérifier aussi après extension.
avant.extend({ '☢': 'radioactive', 'é': 'E' });
apres.extend({ '☢': 'radioactive', 'é': 'E' });
for (const e of [...entrees.slice(0, 2000), 'unicode ♥ ☢ é']) {
  comparaisons++;
  if (appel(avant, e) !== appel(apres, e)) ecarts++;
}
console.log(`${comparaisons} comparaisons, ${ecarts} écart(s)`);
process.exit(ecarts ? 1 : 0);
