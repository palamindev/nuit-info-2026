import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadCatalogue } from '../src/catalogue.js';
import { createGame } from '../src/game.js';
import { loadCasino, loadEnquiry } from '../src/game-config.js';
import { startServer } from '../src/server.js';
import { openStore } from '../src/store.js';
import { museum } from '../src/museum-view.js';

const catalogue = loadCatalogue();
const [first, second] = catalogue.entries;
const id = 'partie';

function setup(t, event, options = {}) {
  const store = openStore(':memory:');
  t.after(() => store.close());
  const casinoConfig = loadCasino();
  for (const [name, value] of Object.entries(casinoConfig.wheel.events)) value.weight = Number(name === event);
  const game = createGame({ store, catalogue, casinoConfig, startingBalance: 100, tilePrice: 10,
    now: () => 0, random: () => 0, ...options });
  return { game, store, view: () => game.read(id) };
}

test('débite la roue et consomme un tour gratuit sans exiger de solde', t => {
  const { game, store, view } = setup(t, 'freeSpin');
  assert.equal(game.spin(id), 303);
  assert.equal(view().state.balance, 75);
  assert.equal(view().state.freeSpins, 1);
  store.update(id, 100, state => { state.balance = 0; });
  assert.equal(game.spin(id), 303);
  assert.equal(view().state.balance, 0);
  assert.equal(view().state.lastSpin.free, true);
  assert.equal(view().state.freeSpins, 1);
  store.update(id, 100, state => { state.freeSpins = 0; });
  assert.equal(game.spin(id), 409);
  assert.equal(view().state.balance, 0);
});

for (const [draw, rarity, coins] of [[0, 'commun', 5], [0.8, 'rare', 10], [0.97, 'legendaire', 15]]) {
  test(`ouvre aussitôt un coffre ${rarity} gagné à la roue et compense ses doublons`, t => {
    const { game, store, view } = setup(t, 'freeChest', { random: () => draw });
    store.update(id, 100, state => { state.unlocked = catalogue.entries.map(entry => entry.id); });
    assert.equal(game.spin(id), 303);
    const { state } = view();
    assert.deepEqual(state.chests, []);
    assert.equal(state.lastSpin.rarity, rarity);
    assert.equal(state.lastSpin.opening, state.lastOpening.id);
    assert.deepEqual({ ...state.lastOpening, id: null }, { id: null, rarity, works: [], coins });
    assert.equal(state.balance, 75 + coins);
  });
}

for (const [event, expected] of [['doubleBalance', 150], ['halveBalance', 37], ['resetBalance', 0]]) {
  test(`applique ${event} sur le solde après débit`, t => {
    const { game, view } = setup(t, event);
    assert.equal(game.spin(id), 303);
    assert.equal(view().state.balance, expected);
  });
}

for (const [event, price] of [['raiseZonePrice', 13], ['lowerZonePrice', 8]]) {
  test(`applique ${event} à une zone et facture le nouveau prix`, t => {
    const { game, view } = setup(t, event);
    assert.equal(game.spin(id), 303);
    const affected = { x: -1, y: 0 };
    assert.equal(view().priceFor(affected), price);
    assert.equal(view().priceFor({ x: -1, y: 4 }), price);
    assert.equal(view().priceFor({ x: 5, y: 0 }), 10);
    assert.equal(game.buy(id, affected), 303);
    assert.equal(view().state.balance, 75 - price);
  });
}

test('retire aussi le placement de l’œuvre perdue et signale une perte impossible', t => {
  const { game, store, view } = setup(t, 'loseWork');
  store.update(id, 100, state => {
    state.unlocked = [first.id];
    state.placements = [{ id: first.id, x: 1, y: 3 }];
  });
  assert.equal(game.spin(id), 303);
  assert.deepEqual(view().state.unlocked, []);
  assert.deepEqual(view().state.placements, []);
  assert.equal(game.spin(id), 303);
  assert.equal(view().state.lastSpin.applied, false);
});

test('privilégie une œuvre d’un set et propose une œuvre encore inconnue à défaut', t => {
  const fixture = loadCatalogue(new URL('fixtures/expositions.json', import.meta.url));
  const { game, view } = setup(t, 'unlockSetWork', { catalogue: fixture, random: () => 0.99 });
  assert.equal(game.spin(id), 303);
  assert.deepEqual(view().state.unlocked, ['vitrine-test']);
  assert.equal(game.spin(id), 303);
  assert.equal(game.spin(id), 303);
  assert.deepEqual(view().state.unlocked, ['vitrine-test', 'socle-test', 'assise-test']);
});

test('conserve le choix d’une période et n’accorde qu’une œuvre parmi les options', t => {
  const { game, view } = setup(t, 'choosePeriodWork');
  assert.equal(game.spin(id), 303);
  const { choices } = view().wheel;
  assert.ok(choices.length > 1);
  assert.ok(choices.every(entry => entry.period === choices[0].period));
  // La roue nomme la décennie tirée au lieu d’une « période » abstraite.
  const decade = choices[0].period.replace('annees-', 'années ');
  const { html } = museum(view(), catalogue);
  assert.match(html, new RegExp(`Décennie tirée : ${decade}`));
  assert.match(html, new RegExp(`Choisissez une œuvre des ${decade} à débloquer`));
  assert.equal(game.chooseWork(id, 'introuvable'), 409);
  assert.equal(game.chooseWork(id, choices[0].id), 303);
  assert.deepEqual(view().state.unlocked, [choices[0].id]);
  assert.equal(game.chooseWork(id, choices[1].id), 409);
});

for (const [event, factor] of [['incomeBoost', 2], ['incomePenalty', 0.5]]) {
  test(`calcule ${event} jusqu’à trois minutes, même en sautant l’échéance`, t => {
    let time = 0;
    const { game, store, view } = setup(t, event, { now: () => time });
    store.update(id, 100, state => {
      state.unlocked = [first.id];
      state.placements = [{ id: first.id, x: 1, y: 3 }];
    });
    const { rate } = view();
    time = 2250;
    assert.equal(game.spin(id), 303);
    assert.equal(view().rate, rate * factor);
    time = 185000;
    assert.equal(view().rate, rate);
    assert.equal(view().state.balance, 75 + Math.floor(rate * (180 * factor + 5)));
  });
}

test('limite chaque occurrence active à une récompense sans altérer la collection', t => {
  let time = 0;
  const enquiryConfig = { firstDelaySeconds: 1, spacingSeconds: 5, durationSeconds: 3, rewardCoins: 10 };
  assert.throws(() => loadEnquiry({ ...enquiryConfig, durationSeconds: 6 }), /enquête/);
  const { game, store, view } = setup(t, 'freeSpin', { now: () => time, enquiryConfig });
  const placements = [{ id: first.id, x: 1, y: 3 }, { id: second.id, x: 3, y: 3 }];
  store.update(id, 100, state => {
    state.unlocked = [first.id, second.id];
    state.placements = placements;
  });
  assert.equal(view().anomaly, null);
  for (const [slot, kind] of ['stars', 'text', 'swap', 'search'].entries()) {
    time = 1000 + slot * 5000;
    const before = view();
    assert.equal(before.anomaly.kind, kind);
    if (kind === 'swap') {
      assert.equal(before.anomaly.swap.length, 2);
      assert.notEqual(before.anomaly.swap[0][1], catalogue.byId.get(before.anomaly.swap[0][0]).sprite);
    }
    const occurrence = view().anomaly.slot;
    assert.equal(game.reportAnomaly(id, kind, occurrence - 1), 409);
    const balance = view().state.balance;
    assert.equal(game.reportAnomaly(id, kind, occurrence), 303);
    assert.equal(game.reportAnomaly(id, kind, occurrence), 409);
    assert.equal(view().state.balance, balance + 10);
    assert.deepEqual(view().state.placements, placements);
    assert.equal(view().rate, before.rate);
    assert.equal(view().evaluation.stars, before.evaluation.stars);
  }
  time = 31000;
  assert.equal(view().anomaly.kind, 'swap');
  time = 34000;
  assert.equal(view().anomaly, null);
  assert.equal(game.reportAnomaly(id, 'swap', 6), 409);
  time = 1000;
  assert.equal(game.reportAnomaly(id, 'stars', 0), 409);
});

test('sert la roue et retrouve son choix et le signalement après redémarrage', async t => {
  const casinoConfig = loadCasino();
  for (const [name, value] of Object.entries(casinoConfig.wheel.events)) value.weight = Number(name === 'choosePeriodWork');
  const dir = await mkdtemp(join(tmpdir(), 'roberto-defis-'));
  const options = {
    port: 0, databasePath: join(dir, 'roberto.sqlite'), startingBalance: 100, now: () => 0,
    casinoConfig, random: () => 0,
    enquiryConfig: { firstDelaySeconds: 0, spacingSeconds: 5, durationSeconds: 3, rewardCoins: 10 }
  };
  let server;
  const close = () => new Promise(resolve => server.close(resolve));
  t.after(async () => {
    if (server?.listening) await close();
    await rm(dir, { recursive: true, force: true });
  });
  const url = path => `http://127.0.0.1:${server.address().port}${path}`;
  server = await startServer(options);
  const page = await fetch(url('/musee'), { headers: { Accept: 'text/html' } });
  assert.match(await page.text(), /Roue de la fortune/);
  const cookie = page.headers.get('set-cookie').split(';')[0];
  const headers = { Accept: 'text/html', Cookie: cookie };
  const post = (path, fields = {}) => fetch(url(path), {
    method: 'POST', headers, body: new URLSearchParams(fields), redirect: 'manual'
  });
  assert.match(await (await fetch(url('/musee/etat'), { headers })).text(), /&quot;stars&quot;/);
  assert.equal((await post('/musee/anomalies', { type: 'stars', occurrence: '0' })).status, 303);
  assert.equal((await post('/musee/anomalies', { type: 'stars', occurrence: '0' })).status, 409);
  const spin = await post('/musee/roue');
  assert.equal(spin.status, 303);
  assert.equal(spin.headers.get('location'), '/musee#fenetre-roue');
  await close();
  server = await startServer(options);
  assert.equal(await (await fetch(url('/musee/solde'), { headers })).text(), '85');
  assert.equal((await post('/musee/anomalies', { type: 'stars', occurrence: '0' })).status, 409);
  const choice = (await (await fetch(url('/musee'), { headers })).text())
    .match(/action="\/musee\/roue\/oeuvre"[\s\S]*?<option value="([^"]+)"/)?.[1];
  assert.ok(choice);
  assert.equal((await post('/musee/roue/oeuvre', { oeuvre: choice })).status, 303);
  assert.equal((await post('/musee/roue/oeuvre', { oeuvre: choice })).status, 409);
});
