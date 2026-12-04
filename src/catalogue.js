import { readFileSync, statSync } from 'node:fs';

const defaultPath = new URL('../content/expositions.json', import.meta.url);
const publicPath = new URL('../public/', import.meta.url);
const sprites = new Map(JSON.parse(readFileSync(new URL('sprites/sprites.json', publicPath), 'utf8'))
  .oeuvres.map(({ id, fichier }) => [id, fichier]));
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function validSource(source) {
  if (typeof source?.label !== 'string' || !source.label.trim() ||
      typeof source.url !== 'string' || !/^https?:\/\//i.test(source.url)) return false;
  const url = URL.parse(source.url);
  return Boolean(url && !url.username && !url.password);
}

function validImage(image) {
  if (typeof image?.src !== 'string' || !/^\/(media|sprites)\/[a-z\d_-]+\.(png|jpe?g|webp|avif)$/i.test(image.src) ||
      typeof image.alt !== 'string' || !image.alt.trim() ||
      (image.credit !== undefined && (typeof image.credit !== 'string' || !image.credit.trim()))) return false;
  return Boolean(statSync(new URL(image.src.slice(1), publicPath), { throwIfNoEntry: false })?.isFile());
}

export function loadCatalogue(path = defaultPath) {
  const entries = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(entries)) throw new Error('Le catalogue doit être un tableau.');

  const byId = new Map();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !slug.test(entry.id)) {
      throw new Error('Identifiant de fiche invalide.');
    }
    if (byId.has(entry.id)) throw new Error(`Identifiant de fiche dupliqué : ${entry.id}`);
    if (
      typeof entry.title !== 'string' || !entry.title.trim() ||
      typeof entry.text !== 'string' || !entry.text.trim() ||
      !Number.isInteger(entry.year) || entry.year < 2006 || entry.year > 2046 ||
      !['historique', 'fictif'].includes(entry.status) ||
      (entry.sources !== undefined && (!Array.isArray(entry.sources) || !entry.sources.every(validSource))) ||
      (entry.images !== undefined && (!Array.isArray(entry.images) || !entry.images.every(validImage)))
    ) {
      throw new Error(`Fiche invalide : ${entry.id}`);
    }
    entry.footprint ??= [{ x: 0, y: 0 }];
    entry.sets ??= [];
    entry.sequences ??= [];
    if (!Array.isArray(entry.footprint) ||
      entry.footprint.some(cell => !cell || !Number.isSafeInteger(cell.x) || !Number.isSafeInteger(cell.y)) ||
      !entry.footprint.some(({ x, y }) => x === 0 && y === 0) ||
      new Set(entry.footprint.map(({ x, y }) => `${x},${y}`)).size !== entry.footprint.length ||
      [entry.sets, entry.sequences].some(values => !Array.isArray(values) ||
        new Set(values).size !== values.length ||
        values.some(value => typeof value !== 'string' || !slug.test(value))) ||
      (entry.period !== undefined && (typeof entry.period !== 'string' || !slug.test(entry.period)))) {
      throw new Error(`Données de jeu invalides : ${entry.id}`);
    }
    entry.sprite = sprites.get(entry.id) ?? 'socle-vide.png';
    byId.set(entry.id, entry);
  }
  const timeline = [...entries].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id, 'en'));
  return { entries, byId, timeline };
}
