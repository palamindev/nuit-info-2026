import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadCatalogue } from '../src/catalogue.js';
import { accrue, createEconomy } from '../src/economy.js';
import { createGame } from '../src/game.js';
import { loadBalance, loadCasino, loadProgression, weightedKey } from '../src/game-config.js';
import { exhibitions, key, layout } from '../src/grid.js';
import { startServer } from '../src/server.js';
import { openStore } from '../src/store.js';
import { defaultClock, formatGameTime, gameTime, startDate } from '../src/clock.js';
import { museumStatus } from '../src/museum-view.js';

const cataloguePath = new URL('./fixtures/expositions.json', import.meta.url);
const catalogue = loadCatalogue(cataloguePath);
const close = server => new Promise(resolve => server.close(resolve));

test('valide les réglages et tire les raretés avec des poids normalisés', () => {
  const casino = loadCasino();
  assert.throws(() => loadCasino({ ...casino, wheel: { ...casino.wheel, events: {} } }), /casino/);
  casino.wheel.events.incomeBoost.durationSeconds = 0;
  assert.throws(() => loadCasino(casino), /casino/);
  const balance = loadBalance();
  balance.income.intervalSeconds = 0;
  assert.throws(() => loadBalance(balance), /équilibrage/);
  assert.throws(() => loadProgression({ ...loadProgression(), startingBalance: null, initialWork: true }), /progression/);
  assert.throws(() => loadProgression({ ...loadProgression(), tilePrice: -1 }), /progression/);
  assert.throws(() => loadProgression({ ...loadProgression(), inspectionDelay: { minSeconds: 2, maxSeconds: 1 } }), /progression/);
  const weights = { commun: { weight: 150 }, rare: { weight: 40 }, legendaire: { weight: 10 } };
  assert.equal(weightedKey(weights, () => 0.749), 'commun');
  assert.equal(weightedKey(weights, () => 0.75), 'rare');
  assert.equal(weightedKey(weights, () => 0.95), 'legendaire');
});

test('active une seule fois les règles de départ sur une partie créée avant leur intégration', () => {
  const store = openStore(':memory:');
  try {
    const id = 'partie';
    const initial = createGame({ store, catalogue, now: () => 0 });
    assert.equal(initial.read(id).state.balance, null);
    assert.deepEqual(initial.read(id).state.chests, []);

    const game = createGame({
      store, catalogue, startingBalance: 20, initialWork: true, tilePrice: 10, now: () => 10000, random: () => 0.99
    });
    const after = game.read(id).state;
    const last = catalogue.entries.at(-1).id;
    assert.equal(after.incomeClock.paidThrough, 10000);
    assert.equal(after.balance, 20);
    // La première invention est offerte directement, sans coffre.
    assert.deepEqual(after.chests, []);
    assert.deepEqual(after.unlocked, [last]);
    assert.deepEqual({ ...after.lastOpening, id: null }, { id: null, rarity: null, works: [last], coins: 0 });
    assert.equal(game.buy(id, { x: 5, y: 0 }), 303);
    assert.equal(game.read(id).state.balance, 10);
    assert.deepEqual(game.read(id).state.unlocked, [last]);
    // Recommencer efface la sauvegarde : la partie repart avec le solde et l’invention de départ.
    assert.equal(game.reset(id), 303);
    const fresh = game.read(id).state;
    assert.equal(fresh.balance, 20);
    assert.deepEqual(fresh.purchasedTiles, []);
    assert.deepEqual(fresh.unlocked, [last]);
    assert.notEqual(fresh.lastOpening.id, after.lastOpening.id);
  } finally {
    store.close();
  }
});

test('ouvre les coffres en attente d’une ancienne sauvegarde', () => {
  const store = openStore(':memory:');
  try {
    store.update('partie', 20, state => {
      state.chests = [{ id: 'ancien', rarity: 'commun' }];
      state.starterChestGranted = true;
    });
    const game = createGame({ store, catalogue, startingBalance: 20, initialWork: true, now: () => 0, random: () => 0 });
    const { state } = game.read('partie');
    assert.deepEqual(state.chests, []);
    assert.deepEqual(state.unlocked, [catalogue.entries[0].id]);
    assert.equal(state.lastOpening.rarity, 'commun');
  } finally {
    store.close();
  }
});

test('distingue deux couloirs de longueurs différentes entre les mêmes salles', () => {
  const purchasedTiles = [];
  function rectangle(x, y, width, height) {
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) purchasedTiles.push({ x: x + dx, y: y + dy });
    }
  }
  rectangle(5, 0, 3, 2);
  rectangle(8, 0, 4, 6);
  rectangle(5, 3, 2, 2);
  rectangle(7, 3, 1, 3);
  const map = layout({ initialSize: 5, purchasedTiles });
  assert.equal(map.roomCount, 2);
  assert.deepEqual(map.corridors.map(({ cells }) => cells.length / 2).sort(), [2, 3]);
  assert.ok(map.corridors.every(({ rooms }) => rooms[0] !== rooms[1] && rooms.every(Number.isInteger)));
  assert.equal(map.locked.has(key({ x: 2, y: -1 })), false);
});

test('teste les effets économiques, les limites et la note documentée par les spécifications', () => {
  const configuration = loadBalance();
  const fixture = Array.from({ length: 22 }, (_, index) => ({
    id: String(index),
    period: index < 6 ? 'a' : 'b',
    sets: index < 11 ? [index < 6 ? 's1' : 's2'] : [],
    sequences: index < 6 ? ['suite'] : []
  }));
  const state = { unlocked: fixture.slice(0, 11).map(({ id }) => id), purchasedTiles: Array(16) };
  const accessible = fixture.slice(0, 11).map((entry, index) => ({ entry, room: index < 6 ? 0 : 1 }));
  const economy = createEconomy({ entries: fixture }, configuration);
  const { activeBonuses, rate } = economy.evaluate(state, accessible);
  // Two room bonuses, one sequence and one fully unlocked period.
  assert.equal(activeBonuses, 4);
  assert.ok(Math.abs(rate - 11 * 0.8 * 1.2 * 1.15 * 1.25) < 1e-10);
  const report = economy.inspect(state, accessible);
  assert.equal(report.parts.length, 5);
  assert.equal(report.parts[2].score, 11 / 12);
  assert.ok(Math.abs(economy.evaluate({ ...state, report }, accessible).rate - rate * (1 + report.stars / 10)) < 1e-10);
  configuration.income.stacking.maxCompletePeriodBonuses = 0;
  assert.equal(createEconomy({ entries: fixture }, configuration).inspect(state, accessible).stars, 3.57);
  configuration.income.stacking.method = 'add';
  assert.ok(Math.abs(createEconomy({ entries: fixture }, configuration).evaluate(state, accessible).rate -
    11 * (1 + 0.2 - 0.2) * 1.15) < 1e-10);
});

test('verse 12 pièces après cinq secondes à deux œuvres de la même période et conserve les fractions', () => {
  const state = {
    balance: 20, unlocked: ['socle-test', 'assise-test'],
    incomeClock: { paidThrough: 0, calculatedThrough: 0, pending: 0 }
  };
  const works = state.unlocked.map(id => ({ entry: catalogue.byId.get(id), room: 0 }));
  const { rate } = createEconomy(catalogue, loadBalance()).evaluate(state, works);
  assert.equal(rate, 2.4);
  const shorter = structuredClone(state);
  accrue(state, rate, 5000, 5000);
  for (let elapsed = 1000; elapsed <= 5000; elapsed += 1000) accrue(shorter, rate, elapsed, 1000);
  assert.equal(state.balance, 32);
  assert.equal(shorter.balance, 32);
  accrue(state, rate, 5000, 5000);
  assert.equal(state.balance, 32);
});

test('refuse une emprise dans un couloir, une pose devant l’entrée et une œuvre rendue inaccessible', () => {
  const store = openStore(':memory:');
  try {
    const obstacle = { ...catalogue.byId.get('socle-test'), id: 'obstacle' };
    const expanded = {
      entries: [...catalogue.entries, obstacle],
      byId: new Map(catalogue.byId).set(obstacle.id, obstacle)
    };
    const game = createGame({ store, catalogue: expanded, startingBalance: 20, tilePrice: 10, now: () => 0 });
    const id = 'partie';
    const state = game.read(id).state;
    store.update(id, 20, draft => {
      draft.unlocked.push(...expanded.entries.map(entry => entry.id));
      for (let y = 0; y < 5; y++) {
        for (let x = 7; x < 10; x++) draft.purchasedTiles.push({ x, y });
      }
      for (const x of [5, 6]) for (const y of [2, 3]) draft.purchasedTiles.push({ x, y });
    });
    assert.equal(game.buy(id, { x: 2, y: -1 }), 400);
    assert.equal(game.place(id, 'vitrine-test', { x: 4, y: 2 }), 409);
    assert.equal(game.place(id, 'socle-test', { x: 2, y: 0 }), 409);
    assert.equal(game.place(id, 'socle-test', { x: 8, y: 2 }), 303);
    assert.equal(game.place(id, 'vitrine-test', { x: 1, y: 1 }), 303);
    assert.equal(game.place(id, 'assise-test', { x: 1, y: 0 }), 303);
    assert.equal(game.place(id, 'obstacle', { x: 3, y: 0 }), 409);
    assert.deepEqual(game.read(id).state.placements[0], { id: 'socle-test', x: 8, y: 2 });
    assert.equal(game.read(id).state.balance, state.balance);

    const blockedState = {
      ...game.read(id).state,
      placements: [...game.read(id).state.placements, { id: 'obstacle', x: 3, y: 0 }]
    };
    const reloaded = exhibitions(layout(blockedState), blockedState.placements, expanded);
    assert.ok(!reloaded.accessible.some(work => work.entry.id === 'socle-test'));
  } finally {
    store.close();
  }
});

test('offre une invention, ouvre un coffre, place deux œuvres, inspecte, encaisse et agrandit via HTTP puis recharge SQLite', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'roberto-jeu-'));
  const databasePath = join(dir, 'partie.sqlite');
  let time = 0;
  // Invention de départ, puis les trois tirages du coffre légendaire.
  const draws = [0, 0.4, 0, 0];
  const delays = [0, 0.99, 0];
  const options = {
    port: 0, databasePath, cataloguePath, startingBalance: 20, initialWork: true,
    inspectionDelay: { minSeconds: 3, maxSeconds: 5 }, inspectionRandom: () => delays.shift(),
    tilePrice: 10, now: () => time, random: () => draws.shift()
  };
  let server = await startServer(options);
  let cookie;
  const url = path => `http://127.0.0.1:${server.address().port}${path}`;
  const get = path => fetch(url(path), { headers: cookie ? { Cookie: cookie } : {} });
  async function post(path, fields) {
    const response = await fetch(url(path), {
      method: 'POST', headers: { Cookie: cookie }, body: new URLSearchParams(fields), redirect: 'manual'
    });
    if (response.status === 303) {
      assert.equal(response.headers.get('location'), path === '/musee/boutique' ? '/musee#ouverture' : '/musee');
    }
    await response.text();
    return response.status;
  }

  try {
    const first = await get('/musee');
    cookie = first.headers.get('set-cookie').split(';')[0];
    const html = await first.text();
    // Ni menu des coffres ni coffre de départ : l’invention offerte s’affiche au centre, après le guide.
    assert.doesNotMatch(html, /name="coffre"|fenetre-coffres/);
    assert.match(html, /id="fenetre-aide"[\s\S]*Le musée de Roberto[\s\S]*De retour en 2026/);
    assert.match(html, /action="\/musee\/reinitialiser"/);
    assert.match(html, /data-region="opening" data-opening="[a-f0-9-]{36}"[\s\S]*Votre première invention[\s\S]*Socle d’essai/);
    assert.match(html, /Pingu passera inspecter le musée/);
    assert.doesNotMatch(html, /Lancer l’inspection/);
    assert.match(html, /Découvertes · 1 \/ 3[\s\S]*class="silhouette"[\s\S]*\?\?\?/);
    assert.doesNotMatch(html.slice(html.indexOf('fenetre-catalogue'), html.indexOf('fenetre-chronologie')), /Assise d’essai/);
    const seed = openStore(databasePath);
    try {
      seed.update(cookie.split('=')[1], 20, state => { state.balance = 315; });
    } finally {
      seed.close();
    }
    const results = await Promise.all([post('/musee/boutique', { rarete: 'legendaire' }),
      post('/musee/boutique', { rarete: 'legendaire' })]);
    assert.deepEqual(results.sort(), [303, 409]);
    assert.match(await get('/musee').then(res => res.text()), /Coffre légendaire ouvert[\s\S]*Vitrine d’essai[\s\S]*Doublons convertis en 10 pièces/);
    const place = (oeuvre, cell) => post('/musee/placements', { oeuvre, case: cell });
    assert.equal(await place('assise-test', '3,2'), 409);
    assert.equal(await place('socle-test', '1,2'), 303);
    assert.equal(await place('vitrine-test', '0,2'), 409);
    time = 2000;
    assert.equal(await place('vitrine-test', '3,2'), 303);
    const placed = await get('/musee').then(res => res.text());
    // Une œuvre de deux cases s’affiche sur toute son emprise et occupe chacune de ses cases.
    assert.match(placed, /data-work="vitrine-test" data-anchor="3,2" style="grid-column:5 \/ span 2;grid-row:4 \/ span 1"/);
    assert.match(placed, /data-x="3" data-y="2"\s+data-room="0" data-occupant="vitrine-test"/);
    assert.match(placed, /data-x="4" data-y="2"\s+data-room="0" data-occupant="vitrine-test"/);
    assert.match(placed, /data-place="vitrine-test"[^>]*data-footprint="\[\{&quot;x&quot;:0,&quot;y&quot;:0\},\{&quot;x&quot;:1,&quot;y&quot;:0\}\]"/);
    assert.match(placed, /href="\/expositions\/socle-test" aria-label="Socle d’essai"/);
    assert.match(await get('/expositions/socle-test').then(res => res.text()), /Un meuble d’essai/);
    assert.equal(await post('/musee/inspection', {}), 404);
    assert.equal(await post('/musee/boutique', { rarete: 'royal' }), 400);
    assert.match(placed, /Revenus et bonus[\s\S]*Salle 1[\s\S]*2 œuvre\(s\) accessible\(s\)[\s\S]*Note de Pingu : /);
    assert.match(placed, /class="tile" data-card="socle-test" data-status="exposee"/);
    assert.match(placed, /Découvertes · 2 \/ 3/);
    time = 2999;
    assert.doesNotMatch(await get('/musee/etat').then(res => res.text()), /Nouvelle note/);
    time = 3000;
    const inspection = await get('/musee/etat').then(res => res.text());
    assert.match(inspection, /data-inspected-at="3000"/);
    // La mise à jour en direct remplace le corps de la fenêtre des bonus sans perdre sa classe.
    assert.match(inspection, /class="window-body" data-region="window-bonus"/);
    assert.match(inspection, /Nouvelle note · 1,67 \/ 5 étoiles/);
    assert.match(inspection, /Progression totale/);
    assert.equal(await get('/musee/solde').then(res => res.text()), '25');
    time = 5000;
    const reads = await Promise.all([get('/musee/solde'), get('/musee/solde')]);
    assert.deepEqual(await Promise.all(reads.map(res => res.text())), ['36', '36']);
    assert.equal(await post('/musee/cases', { x: '2', y: '-1' }), 400);
    assert.equal(await post('/musee/cases', { x: '100', y: '100' }), 409);
    assert.equal(await post('/musee/cases', { x: '5', y: '2' }), 303);
    await close(server);
    server = await startServer(options);
    assert.equal(await get('/musee/solde').then(res => res.text()), '26');
    assert.match(await get('/musee').then(res => res.text()), /data-x="5" data-y="2"\s+data-room="0"[\s\S]*Nouvelle note · 1,69/);
    assert.equal(await post('/musee/coffres', {}), 404);
    time = 7999;
    assert.match(await get('/musee/etat').then(res => res.text()), /data-inspected-at="3000"/);
    time = 8000;
    assert.match(await get('/musee/etat').then(res => res.text()), /data-inspected-at="8000"/);
    time = 10000;
    assert.equal(await get('/musee/solde').then(res => res.text()), '43'); // La case achetée relève la note en direct, donc le bonus.
    const terminal = await fetch(url('/musee'), { headers: { Accept: 'text/plain' } });
    assert.equal(terminal.status, 406);
    const home = await fetch(url('/'), { headers: { Accept: 'text/plain' } });
    assert.match(await home.text(), /curl .*\/expositions\/socle-test/);
  } finally {
    if (server.listening) await close(server);
    await rm(dir, { recursive: true, force: true });
  }
});

test('vend les coffres au prix du JSON et refuse un solde insuffisant ou une rareté inconnue', () => {
  const store = openStore(':memory:');
  try {
    const shop = { commun: 7, rare: 12, legendaire: 30 };
    const casino = loadCasino();
    casino.chests.shop = shop;
    const game = createGame({ store, catalogue, startingBalance: 20, now: () => 0, random: () => 0, casinoConfig: casino });
    assert.equal(game.read('partie').chestOffers.rare.price, 12);
    assert.equal(game.read('partie').chestOffers.legendaire.draws, 3);
    assert.equal(game.buyChest('partie', 'royal'), 400);
    assert.equal(game.buyChest('partie', 'legendaire'), 409);
    assert.equal(game.read('partie').state.balance, 20);
    assert.equal(game.buyChest('partie', 'rare'), 303);
    const { state } = game.read('partie');
    // Le coffre acheté s’ouvre aussitôt : le second tirage, identique au premier, devient des pièces.
    assert.deepEqual(state.chests, []);
    assert.equal(state.lastOpening.rarity, 'rare');
    assert.deepEqual(state.lastOpening.works, [catalogue.entries[0].id]);
    assert.equal(state.lastOpening.coins, 5);
    assert.equal(state.balance, 13);
    assert.equal(game.buyChest('partie', 'rare'), 303);
    assert.equal(game.buyChest('partie', 'rare'), 409);
    assert.throws(() => loadCasino({ ...casino, chests: { ...casino.chests, shop: { commun: 5 } } }), /casino/);
    assert.throws(() => loadCasino({ ...casino, chests: { ...casino.chests, shop: { ...shop, rare: -1 } } }), /casino/);
  } finally {
    store.close();
  }
});

test('détaille les bonus de revenu par salle et pour le musée avec le même total que le versement', () => {
  const economy = createEconomy(catalogue, loadBalance());
  const map = layout({ initialSize: 5, purchasedTiles: [] });
  const placements = [{ id: 'socle-test', x: 1, y: 2 }, { id: 'vitrine-test', x: 3, y: 2 }];
  const { accessible } = exhibitions(map, placements, catalogue);
  const state = { unlocked: ['socle-test', 'vitrine-test'], purchasedTiles: [], report: { stars: 2 } };
  const { rate, details } = economy.evaluate(state, accessible);
  assert.equal(details.rooms.length, 1);
  assert.equal(details.rooms[0].works, 2);
  assert.ok(Math.abs(details.subtotal * details.multiplier - rate) < 1e-9);
  assert.ok(Math.abs(details.rooms.reduce((sum, room) => sum + room.total, 0) - details.subtotal) < 1e-9);
  const stars = details.museumBonuses.find(bonus => bonus.kind === 'stars');
  assert.deepEqual(stars, { kind: 'stars', stars: 2, factor: 1.2 });
  const sameEra = catalogue.byId.get('socle-test').period === catalogue.byId.get('vitrine-test').period;
  assert.equal(details.rooms[0].periodBonuses.length, sameEra ? 1 : 0);
});

test('fait avancer l’horloge du musée de 8 h à 18 h puis passe au lendemain sans nuit', () => {
  const clock = { startedAt: 0, startDate: '2026-12-04' };
  // Une minute du musée dure secondsPerGameHour / 60 secondes réelles (0,5 s par défaut).
  const at = minutes => formatGameTime(gameTime(clock, minutes * defaultClock.secondsPerGameHour * 1000 / 60, defaultClock));
  assert.deepEqual(at(0), { date: 'ven. 4 déc. 2026', time: '08:00' });
  assert.deepEqual(at(150), { date: 'ven. 4 déc. 2026', time: '10:30' });
  assert.deepEqual(at(599), { date: 'ven. 4 déc. 2026', time: '17:59' });
  // À 18 h, le musée rouvre aussitôt le lendemain à 8 h.
  assert.deepEqual(at(600), { date: 'sam. 5 déc. 2026', time: '08:00' });
  assert.deepEqual(at(600 * 28), { date: 'ven. 1 janv. 2027', time: '08:00' });
  assert.throws(() => loadBalance({ ...loadBalance(), clock: { secondsPerGameHour: 60, openingHour: 18, closingHour: 8 } }), /horloge/);
});

test('affiche la date, l’heure et le revenu par heure du musée', () => {
  const store = openStore(':memory:');
  try {
    let time = 0;
    const game = createGame({ store, catalogue, startingBalance: 20, now: () => time });
    const first = game.read('partie');
    const start = first.state.clockStartedAt;
    assert.equal(first.state.clockStartDate, startDate(0));
    time = 45 * 1000; // une heure et demie du musée, à 30 s réelles par heure
    const view = game.read('partie');
    assert.equal(view.state.clockStartedAt, start);
    const html = museumStatus(view);
    assert.match(html, /data-clock-time>09:30</);
    assert.match(html, /data-hour-ms="30000"/);
    assert.match(html, /<small>\/h<\/small>/);
    assert.doesNotMatch(html, /<small>\/s<\/small>/);
  } finally {
    store.close();
  }
});
