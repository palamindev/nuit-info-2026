import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { loadCatalogue } from '../src/catalogue.js';
import { startServer } from '../src/server.js';

const cataloguePath = new URL('./fixtures/expositions.json', import.meta.url);

async function localServer(t, options = {}) {
  const server = await startServer({ port: 0, host: '127.0.0.1', databasePath: ':memory:', ...options });
  t.after(() => new Promise(resolve => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('négocie le format à la racine pour le navigateur, curl et les préférences explicites', async t => {
  const url = await localServer(t);
  const cases = [
    [{}, 'html'],
    [{ 'User-Agent': 'curl/8.0' }, 'plain'],
    [{ 'User-Agent': 'curl/8.0', Accept: 'text/html' }, 'html'],
    [{ 'User-Agent': 'curl/8.0', Accept: 'text/html, */*' }, 'html'],
    [{ Accept: 'text/plain;q=0.8, text/html;q=0.2' }, 'plain'],
    [{ Accept: 'text/html;q=0, */*;q=1' }, 'plain'],
    [{ 'User-Agent': 'curl/8.0', Accept: 'text/plain;q=0, text/*' }, 'html'],
    [{ 'User-Agent': 'curl/8.0', Accept: 'text/html, text/plain' }, 'plain'],
    [{ Accept: 'text/plain; charset=utf-8' }, 'plain'],
    [{ Accept: 'text/plain; charset=iso-8859-1' }, null],
    [{ Accept: 'application/json' }, null],
    [{ Accept: 'text/html;q=0, text/plain;q=0' }, null]
  ];
  for (const [headers, format] of cases) {
    const response = await fetch(url, { headers });
    const body = await response.text();
    assert.equal(response.headers.get('vary'), 'Accept, User-Agent');
    assert.equal(response.status, format ? 200 : 406, JSON.stringify(headers));
    if (!format) continue;
    assert.equal(response.headers.get('content-type'), `text/${format}; charset=utf-8`);
    assert.match(body, /Roberto/);
    if (format === 'html') assert.match(body, /^<!doctype html>/);
    else {
      assert.doesNotMatch(body, /<[^>]+>/);
      assert.match(body, /curl -sL --max-time 10 URL_PUBLIQUE\/expositions/);
      assert.ok(body.split('\n').every(line => [...line].length <= 80));
    }
  }
  const catalogue = await fetch(url + '/expositions').then(response => response.text());
  assert.match(catalogue, /\/expositions\/pupitre-gpt3-h36/);
  assert.doesNotMatch(catalogue, /d’essai/);
});

test('sert le même catalogue et les mêmes fiches dans les deux formats', async t => {
  const url = await localServer(t, { cataloguePath });
  for (const format of ['html', 'plain']) {
    const get = path => fetch(url + path, { headers: { Accept: `text/${format}` } });
    const catalogue = await get('/expositions').then(response => response.text());
    assert.match(catalogue, /\/expositions\/socle-test/);
    const fiche = await get('/expositions/socle-test').then(response => response.text());
    assert.match(fiche, /Socle d’essai/);
    assert.match(fiche, format === 'html' ? /&lt; &amp; &gt;/ : /< & >/);
    assert.match(fiche, /2040 · Fictif/);
    const historical = await get('/expositions/vitrine-test').then(response => response.text());
    if (format === 'html') {
      assert.match(historical, /<a href="https:\/\/example\.test\/notice\?a=1&amp;b=2">Source d’essai &lt; &amp; &gt;<\/a>/);
      assert.match(historical, /<img src="\/sprites\/socle-vide.png" alt="Socle vide">/);
      assert.match(historical, /<figcaption>Illustration de test &lt; &amp; &gt;<\/figcaption>/);
    } else {
      assert.match(historical, /Sources\nSource d’essai < & >\nhttps:\/\/example\.test\/notice\?a=1&b=2/);
      assert.match(historical, /Illustrations\nSocle vide · Illustration de test < & >/);
    }
    const chronology = await get('/chronologie').then(response => response.text());
    assert.match(chronology, /Assise d’essai[\s\S]*Vitrine d’essai[\s\S]*Socle d’essai/);
    const missing = await get('/expositions/inconnue');
    assert.equal(missing.status, 404);
    assert.match(await missing.text(), /Fiche introuvable/);
  }
});

test('prépare les trois commandes terminal avec l’origine publique configurée', async t => {
  const origin = 'https://musee.example';
  const url = await localServer(t, { cataloguePath, publicUrl: origin + '/' });
  const response = await fetch(url, { headers: { Accept: 'text/plain' } });
  const lines = (await response.text()).split('\n');
  const paths = ['/expositions', '/expositions/socle-test', '/chronologie'];
  assert.deepEqual(lines.filter(line => line.startsWith('curl ')),
    paths.map(path => 'curl -sL --max-time 10 ' + origin + path));

  const longer = await localServer(t, { cataloguePath, publicUrl: 'https://' + 'a'.repeat(60) + '.example' });
  const fallback = await fetch(longer, { headers: { Accept: 'text/plain' } }).then(res => res.text());
  assert.match(fallback, /URL_PUBLIQUE\/expositions\/socle-test/);
  assert.ok(fallback.split('\n').every(line => line.length <= 80));
  await assert.rejects(startServer({ port: 0, databasePath: ':memory:', publicUrl: origin + '/musee' }), /PUBLIC_URL/);
});

test('refuse les identifiants en double, les années hors période et les références invalides', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'roberto-catalogue-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'catalogue.json');
  const entry = loadCatalogue(cataloguePath).entries[0];
  await writeFile(path, JSON.stringify([entry, entry]));
  assert.throws(() => loadCatalogue(path), /dupliqué/);
  await writeFile(path, JSON.stringify([{ ...entry, year: 2047 }]));
  assert.throws(() => loadCatalogue(path), /Fiche invalide/);
  await writeFile(path, JSON.stringify([{ ...entry, sources: [{ label: 'Notice', url: '/notice' }] }]));
  assert.throws(() => loadCatalogue(path), /Fiche invalide/);
  await writeFile(path, JSON.stringify([{ ...entry, images: [{ src: '/media/absente.png', alt: 'Photo' }] }]));
  assert.throws(() => loadCatalogue(path), /Fiche invalide/);
});

async function startFixtureProcess(databasePath) {
  const serverUrl = new URL('../src/server.js', import.meta.url);
  const options = {
    port: 0, host: '127.0.0.1', databasePath,
    startingBalance: 32, tileOffer: { x: 5, y: 0, price: 10 }
  };
  const code = `
    import { startServer } from ${JSON.stringify(serverUrl.href)};
    const server = await startServer(${JSON.stringify(options)});
    process.on('message', () => server.close(() => process.disconnect()));
    console.log(server.address().port);
  `;
  const child = spawn(process.execPath, ['--input-type=module', '--eval', code], {
    stdio: ['ignore', 'pipe', 'inherit', 'ipc']
  });
  const exited = once(child, 'close');
  async function stop() {
    if (child.connected) child.send('close');
    const [exitCode] = await exited;
    assert.equal(exitCode, 0);
  }
  const output = createInterface({ input: child.stdout });
  const result = await Promise.race([once(output, 'line'), exited.then(() => {
    throw new Error('Le serveur de test s’est arrêté avant de démarrer.');
  })]);
  return { url: `http://127.0.0.1:${result[0]}`, stop };
}

test('achète une case dans une transaction et la retrouve après redémarrage du processus', { timeout: 15000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'roberto-sqlite-'));
  const database = join(dir, 'partie.sqlite');
  let running;
  try {
    running = await startFixtureProcess(database);
    const open = await fetch(running.url + '/musee');
    assert.equal(open.headers.get('cache-control'), 'no-store');
    const Cookie = open.headers.get('set-cookie').split(';')[0];
    assert.match(await open.text(), /Solde · 32/);
    const buy = (url, body) => fetch(url + '/musee/cases', {
      method: 'POST', redirect: 'manual', headers: { Cookie }, body: new URLSearchParams(body)
    });
    const invalid = await buy(running.url, { x: '6', y: '0' });
    assert.equal(invalid.status, 400);
    await invalid.text();
    const purchase = await buy(running.url, { x: '5', y: '0' });
    assert.equal(purchase.status, 303);
    assert.equal(purchase.headers.get('location'), '/musee');
    const duplicate = await buy(running.url, { x: '5', y: '0' });
    assert.equal(duplicate.status, 409);
    await duplicate.text();
    await running.stop();

    running = await startFixtureProcess(database);
    const restored = await fetch(running.url + '/musee', { headers: { Cookie } });
    const html = await restored.text();
    assert.match(html, /Solde · 22/);
    assert.match(html, /data-x="5" data-y="0"\s+data-room="0"/);
    assert.doesNotMatch(html, /Acheter une case/);
    const otherMuseum = await fetch(running.url + '/musee');
    assert.match(await otherMuseum.text(), /data-x="5" data-y="0" data-price="10"/);
  } finally {
    try {
      await running?.stop();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
});
