import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadCatalogue } from '../src/catalogue.js';
import { createGame } from '../src/game.js';
import { loadPingu } from '../src/game-config.js';
import { startServer } from '../src/server.js';
import { openStore } from '../src/store.js';

const catalogue = loadCatalogue(new URL('./fixtures/expositions.json', import.meta.url));
const id = 'partie';
const pinguConfig = { walkSpeed: 400, strikeSeconds: 4, maxStrikes: 3, attackSeconds: 60, blockSeconds: 30, forcedZoom: 192 };

function setup(t) {
  const store = openStore(':memory:');
  t.after(() => store.close());
  let time = 0;
  const game = createGame({ store, catalogue, startingBalance: 101, tilePrice: 10, pinguConfig, now: () => time });
  const view = () => game.read(id);
  view();
  const start = () => {
    assert.equal(game.pingu(id, 'start'), 303);
    return view().pingu.attack;
  };
  return { game, store, view, start, tick: ms => { time += ms; } };
}

test('valide la configuration du mini-jeu de Pingu', () => {
  assert.equal(loadPingu().maxStrikes > 0, true);
  assert.throws(() => loadPingu({ ...pinguConfig, blockSeconds: 0 }), /Pingu/);
  assert.throws(() => loadPingu({ ...pinguConfig, attackSeconds: 5 }), /Pingu/);
  assert.throws(() => loadPingu({ ...pinguConfig, forcedZoom: 64 }), /Pingu/);
});

test('ne démarre qu’une attaque à la fois et refuse un coup sans jeton ni attaque', t => {
  const { game, start, view, tick } = setup(t);
  assert.equal(game.pingu(id, 'strike', 'faux', 'balance'), 409);
  assert.equal(game.pingu(id, 'danse'), 400);
  const token = start();
  assert.match(token, /^[0-9a-f-]{36}$/);
  assert.equal(game.pingu(id, 'start'), 409);
  assert.equal(game.pingu(id, 'strike', 'autre', 'balance'), 409);
  assert.equal(game.pingu(id, 'strike', token, 'inconnu'), 409);
  // Le joueur arrête Pingu : aucun coup n’est plus accepté et le solde est intact.
  assert.equal(game.pingu(id, 'stop', token), 303);
  assert.equal(game.pingu(id, 'strike', token, 'balance'), 409);
  assert.equal(view().state.balance, 101);
  assert.equal(view().pingu.attack, null);
  // Une attaque oubliée expire d’elle-même.
  const late = start();
  tick(60000);
  assert.equal(game.pingu(id, 'strike', late, 'balance'), 409);
  assert.equal(game.pingu(id, 'start'), 303);
});

test('divise le solde par deux une seule fois et bloque la pastille pendant la durée prévue', t => {
  const { game, start, view, tick } = setup(t);
  const token = start();
  assert.equal(game.pingu(id, 'strike', token, 'balance'), 303);
  assert.equal(view().state.balance, 50);
  assert.equal(game.pingu(id, 'strike', token, 'balance'), 409);
  assert.equal(view().state.balance, 50);
  assert.deepEqual(view().pingu.blocks, [{ target: 'balance', until: 30000 }]);
  // Horloge, revenu et zoom : blocage seul, sans autre pénalité.
  assert.equal(game.pingu(id, 'strike', token, 'zoom'), 303);
  assert.equal(game.pingu(id, 'strike', token, 'clock'), 303);
  assert.equal(view().state.balance, 50);
  // Trois coups au plus : l’attaque est close.
  assert.equal(view().pingu.attack, null);
  assert.equal(game.pingu(id, 'strike', token, 'income'), 409);
  // Une nouvelle attaque ne frappe pas une cible encore bloquée.
  tick(10000);
  const next = start();
  assert.equal(game.pingu(id, 'strike', next, 'balance'), 409);
  tick(20000);
  assert.deepEqual(view().pingu.blocks, []);
  assert.equal(game.pingu(id, 'strike', next, 'balance'), 303);
  assert.equal(view().state.balance, 25);
});

test('retire une invention exposée, libère et bloque ses cases', t => {
  const { game, store, start, view, tick } = setup(t);
  const [work, other] = catalogue.entries;
  store.update(id, 101, state => { state.unlocked.push(work.id, other.id); });
  assert.equal(game.place(id, work.id, { x: 1, y: 2 }), 303);
  const token = start();
  assert.equal(game.pingu(id, 'strike', token, `work:${other.id}`), 409, 'une œuvre en réserve n’est pas une cible');
  assert.equal(game.pingu(id, 'strike', token, `work:${work.id}`), 303);
  const { state, pingu } = view();
  assert.deepEqual(state.placements, []);
  assert.equal(state.unlocked.includes(work.id), false);
  assert.deepEqual(pingu.blocks[0].cells, [{ x: 1, y: 2 }]);
  assert.equal(game.pingu(id, 'strike', token, `work:${work.id}`), 409);
  // La case reste inaccessible pendant le blocage, puis se libère.
  assert.equal(game.place(id, other.id, { x: 1, y: 2 }), 409);
  tick(30000);
  assert.equal(game.place(id, other.id, { x: 1, y: 2 }), 303);
});

test('reverrouille une case de salle achetée, renvoie son œuvre en réserve et retrouve l’état après redémarrage', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'roberto-pingu-'));
  const databasePath = join(dir, 'roberto.sqlite');
  let store;
  t.after(() => { store.close(); return rm(dir, { recursive: true, force: true }); });
  let time = 0;
  const options = { catalogue, startingBalance: 101, tilePrice: 10, pinguConfig, now: () => time };
  store = openStore(databasePath);
  let game = createGame({ store, ...options });
  const work = catalogue.entries[0];
  game.read(id);
  store.update(id, 101, state => { state.unlocked.push(work.id); });
  assert.equal(game.buy(id, { x: 5, y: 2 }), 303);
  assert.equal(game.place(id, work.id, { x: 5, y: 2 }), 303);
  const token = (game.pingu(id, 'start'), game.read(id).pingu.attack);
  assert.equal(game.pingu(id, 'strike', token, 'cell:2,2'), 409, 'une case de départ ne se reverrouille pas');
  assert.equal(game.pingu(id, 'strike', token, 'cell:5,2'), 303);
  assert.equal(game.pingu(id, 'strike', token, 'cell:5,2'), 409);
  store.close();

  store = openStore(databasePath);
  game = createGame({ store, ...options });
  const { state, map, pingu } = game.read(id);
  assert.deepEqual(state.purchasedTiles, []);
  assert.equal(map.locked.has('5,2'), true);
  assert.deepEqual(state.placements, []);
  assert.equal(state.unlocked.includes(work.id), true);
  assert.equal(state.balance, 91);
  assert.deepEqual(pingu.blocks.map(block => block.target), ['cell:5,2']);
  assert.equal(pingu.attack, token);
  // Le rachat de la case attend la fin du blocage.
  assert.equal(game.buy(id, { x: 5, y: 2 }), 409);
  time = 30000;
  assert.equal(game.buy(id, { x: 5, y: 2 }), 303);
  assert.deepEqual(game.read(id).state.purchasedTiles.map(({ x, y }) => ({ x, y })), [{ x: 5, y: 2 }]);
});

test('sert le mini-jeu dans la page du musée et par le formulaire HTTP', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'roberto-pingu-http-'));
  const server = await startServer({ port: 0, databasePath: join(dir, 'roberto.sqlite'), startingBalance: 40, pinguConfig });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  const url = path => `http://127.0.0.1:${server.address().port}${path}`;
  const page = await fetch(url('/musee'), { headers: { Accept: 'text/html' } });
  const html = await page.text();
  assert.match(html, /data-raid="\{&quot;walkSpeed&quot;:400/);
  assert.match(html, /data-region="pingu-blocks"/);
  const headers = { Accept: 'text/html', Cookie: page.headers.get('set-cookie').split(';')[0] };
  const post = fields => fetch(url('/musee/pingu'), { method: 'POST', headers, body: new URLSearchParams(fields), redirect: 'manual' });
  assert.equal((await post({ action: 'start' })).status, 303);
  const token = (await (await fetch(url('/musee'), { headers })).text()).match(/data-attack-token="([^"]+)"/)[1];
  assert.equal((await post({ action: 'strike', tour: token, cible: 'balance' })).status, 303);
  assert.equal((await post({ action: 'strike', tour: token, cible: 'balance' })).status, 409);
  assert.equal(await (await fetch(url('/musee/solde'), { headers })).text(), '20');
  assert.match(await (await fetch(url('/musee/etat'), { headers })).text(), /&quot;target&quot;:&quot;balance&quot;/);
  assert.equal((await post({ action: 'stop', tour: token })).status, 303);
});
