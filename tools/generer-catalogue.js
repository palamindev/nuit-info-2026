import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadCatalogue } from '../src/catalogue.js';

const root = new URL('../', import.meta.url);
const entriesPath = new URL('content/expositions.json', root);
const sourceLink = /\[([^\]]+)\]\((https?:\/\/[^\s]+?)\)(?=\s|$)/g;
const furniture = new Set(['H36', 'H48', 'F18', 'F49']);

export function generateCatalogue({ priorityOnly = false } = {}) {
  const markdown = readFileSync(new URL('docs/liste-inventions_annote.md', root), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('public/sprites/sprites.json', root), 'utf8'));
  const sprites = new Map(manifest.oeuvres.map(sprite => [sprite.reference, sprite]));
  const seen = new Set();
  const entries = [];
  let prefix;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^## 2006/.test(line)) prefix = 'H';
    if (/^## 2026/.test(line)) prefix = 'F';
    if (!prefix || !/^\d+\. /.test(line)) continue;
    const match = /^(\d+)\. (?:(#1) )?\*\*(\d{4}) — (.+?)\*\* (.+?) \*À exposer · (.+?)\*(?=\s*(?:\[|$))(.*)$/.exec(line);
    if (!match) throw new Error(`Notice illisible : ${line}`);
    const [, number, priority, year, title, description, object, tail] = match;
    const reference = prefix + number;
    const sprite = sprites.get(reference);
    if (!sprite || seen.has(reference)) throw new Error(`Référence de sprite incorrecte : ${reference}`);
    seen.add(reference);
    const sources = [...tail.matchAll(sourceLink)].map(([, label, url]) => ({ label, url }));
    if (tail.replace(sourceLink, '').trim()) throw new Error(`Sources illisibles : ${reference}`);
    if (priorityOnly && !priority) continue;

    const { largeur, hauteur } = sprite.emprise;
    const footprint = Array.from({ length: largeur * hauteur }, (_, index) =>
      ({ x: index % largeur, y: Math.floor(index / largeur) }));
    entries.push({
      priority: Boolean(priority),
      entry: {
        id: sprite.id,
        title: title.replace(/\.$/, ''),
        text: `${description}\n\nObjet exposé · ${object}`,
        year: Number(year),
        status: prefix === 'H' ? 'historique' : 'fictif',
        period: `annees-${Math.floor(Number(year) / 10) * 10}`,
        ...(furniture.has(reference) ? { kind: 'meuble' } : {}),
        footprint,
        images: [{ src: `/sprites/${sprite.fichier}`, alt: sprite.objet }],
        ...(sources.length ? { sources } : {})
      }
    });
  }
  if (seen.size !== sprites.size) throw new Error('La liste et le manifeste doivent couvrir les mêmes références.');
  return entries.sort((a, b) => Number(b.priority) - Number(a.priority)).map(({ entry }) => entry);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const entries = generateCatalogue({ priorityOnly: process.argv.includes('--prioritaires') });
  writeFileSync(entriesPath, JSON.stringify(entries, null, 2) + '\n');
  loadCatalogue(entriesPath);
  console.log(`${entries.length} fiches écrites et validées.`);
}
