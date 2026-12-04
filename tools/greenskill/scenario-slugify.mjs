// Scénario GreenSkill sur slugify : 5 000 titres d’articles (français, allemand, russe, symboles)
// transformés en adresses, avec et sans options. Le module mesuré est désigné par SLUGIFY_PATH.
// SLUGIFY_PATH=chemin/slugify.js node .claude/skills/greenskill-analyser/scripts/banc.mjs tools/greenskill/scenario-slugify.mjs
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const words = ['Musée', 'de', 'Roberto', 'l’invention', 'du', 'téléphone', '2046', 'énergie', 'Straße', 'Über',
  'größer', 'Привет', 'мир', '& co', '100 %', 'café-crème', 'Ærøskøbing', '♥', '€ 20', 'naïve', 'Ἀθῆναι', 'fin.'];
let seed = 1;
const random = n => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);

export function setup() {
  const slugify = createRequire(import.meta.url)(resolve(process.env.SLUGIFY_PATH));
  const titles = Array.from({ length: 5000 }, () =>
    Array.from({ length: 4 + random(10) }, () => words[random(words.length)]).join(' '));
  return { slugify, titles };
}

export function run({ slugify, titles }) {
  const out = [];
  for (const title of titles) {
    out.push(slugify(title), slugify(title, { lower: true, strict: true }), slugify(title, { locale: 'de', replacement: '_' }));
  }
  return out.join('\n');
}
