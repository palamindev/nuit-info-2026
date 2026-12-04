import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadCatalogue } from '../src/catalogue.js';
import { generateCatalogue } from '../tools/generer-catalogue.js';

test('intègre les 100 notices annotées, en commençant par #1, avec un sprite distinct par notice', () => {
  const file = new URL('../content/expositions.json', import.meta.url);
  const entries = JSON.parse(readFileSync(file, 'utf8'));
  const priority = generateCatalogue({ priorityOnly: true });
  assert.equal(priority.length, 39);
  assert.equal(entries.length, 100);
  assert.deepEqual(entries.slice(0, priority.length), priority);
  assert.deepEqual(entries, generateCatalogue());
  const catalogue = loadCatalogue(file);
  assert.equal(new Set(catalogue.entries.map(entry => entry.sprite)).size, entries.length);
  assert.ok(catalogue.entries.every(entry => entry.images[0].src === '/sprites/' + entry.sprite));
  assert.equal(catalogue.byId.get('pupitre-gpt3-h36').kind, 'meuble');
});
