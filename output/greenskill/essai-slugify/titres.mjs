// Scénario greenskill : slugify() appelé sur chaque titre transformé en URL.
// SLUGIFY_PATH=<chemin absolu de slugify.js> node banc.mjs titres.mjs --runs 15
// Lot de 5 000 titres réalistes (40 à 120 caractères, accents, ponctuation, quelques
// caractères non latins), options courantes : { lower: true, strict: true } et défaut.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// Version mesurée : argument « --cible avant » (copie d’origine) ou, par défaut, le slugify.js du dépôt.
const cible = process.argv.includes('avant')
  ? './slugify.avant.js'
  : 'C:/Users/yanng/AppData/Local/Temp/claude/s/247085258164/scratchpad/oss/slugify/slugify.js';
const slugify = require(cible);

const mots = [
  'Comment', 'réduire', 'la', 'consommation', 'énergétique', 'd’un', 'site', 'web', 'en', '2026',
  'Guide', 'complet', ':', 'les', 'meilleures', 'pratiques', '&', 'astuces', 'pour', 'développeurs',
  'Été', 'à', 'Noël', '—', 'déjà', '50 %', 'de', 'gain', '!', 'Ça', 'marche', '?', 'Œuvre', 'façade',
  'Straße', 'Müller', 'naïve', 'café', 'São', 'Paulo', '(mise', 'à', 'jour)', '"citation"', '€', '♥',
  'Привет', 'мир', 'Ελλάδα', 'Tiếng', 'Việt', 'jalapeño', 'piñata', 'crème', 'brûlée', '#tag', '/chemin/'
];

// Générateur pseudo-aléatoire déterministe : même lot à chaque exécution.
function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

export function setup() {
  const rnd = lcg(42);
  const titres = [];
  for (let i = 0; i < 5000; i++) {
    let t = '';
    const cible = 40 + Math.floor(rnd() * 80);
    while (t.length < cible) t += (t ? ' ' : '') + mots[Math.floor(rnd() * mots.length)];
    titres.push(t);
  }
  return { titres };
}

export function run({ titres }) {
  const out = new Array(titres.length * 2);
  for (let i = 0; i < titres.length; i++) {
    out[2 * i] = slugify(titres[i], { lower: true, strict: true });
    out[2 * i + 1] = slugify(titres[i]);
  }
  return out;
}
