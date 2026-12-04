import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dealerDraws, handValue } from '../src/blackjack.js';
import { loadCatalogue } from '../src/catalogue.js';
import { createGame } from '../src/game.js';
import { startServer } from '../src/server.js';
import { openStore } from '../src/store.js';

const catalogue = loadCatalogue();
const id = 'partie';

function cardDraws(offerDraws, cards, nextOfferDraws = []) {
  const deck = Array.from({ length: 52 }, (_, card) => card);
  const draws = [...offerDraws, ...cards.map(card => {
    const index = deck.indexOf(card);
    assert.ok(index >= 0);
    const value = (index + 0.5) / deck.length;
    deck.splice(index, 1);
    return value;
  }), ...nextOfferDraws];
  return () => {
    assert.ok(draws.length, 'Tirage inattendu');
    return draws.shift();
  };
}

function setup(t, blackjackRandom, startingBalance = 100) {
  const store = openStore(':memory:');
  t.after(() => store.close());
  const game = createGame({ store, catalogue, blackjackRandom, startingBalance, random: () => 0, now: () => 0 });
  return { game, read: () => game.read(id).state };
}

test('compte les as et fait tirer le croupier selon la valeur de sa main', () => {
  assert.equal(handValue([0, 5]), 17);
  assert.equal(dealerDraws([0, 5]), false);
  assert.equal(dealerDraws([5, 9]), true);
  assert.equal(handValue([0, 13, 9, 8]), 21);
  assert.equal(handValue([9, 10, 11]), 30);
});

for (const { outcome, cards, action, balance } of [
  { outcome: 'win', cards: [9, 5, 12, 22, 18], action: 'stand', balance: 100 },
  { outcome: 'loss', cards: [9, 5, 6, 22, 8], action: 'hit', balance: 0 },
  { outcome: 'tie', cards: [0, 13, 9, 22], balance: 100 }
]) {
  test(`termine une main de blackjack avec l’issue ${outcome} et applique la mise une seule fois`, t => {
    const { game, read } = setup(t, cardDraws([0.49, 0.99], cards, [0, 0]));
    const before = read().blackjack;
    assert.deepEqual(before.offer, { win: 'freeChest', loss: 'resetBalance' });
    assert.equal(game.playBlackjack(id, 'deal', before.token), 303);
    assert.equal(game.playBlackjack(id, 'deal', before.token), 409);
    if (action) {
      const { token, hand } = read().blackjack;
      assert.equal(hand.outcome, 'playing');
      assert.equal(read().balance, 100);
      assert.equal(game.playBlackjack(id, 'reroll', token), 409);
      assert.equal(game.playBlackjack(id, action, token), 303);
      assert.equal(game.playBlackjack(id, action, token), 409);
    }
    const final = read();
    assert.equal(final.blackjack.hand.outcome, outcome);
    assert.equal(final.balance, balance);
    assert.equal(final.lastOpening?.rarity, outcome === 'win' ? 'commun' : undefined);
    assert.equal(final.blackjack.hand.effect?.event, before.offer[outcome]);
    // La main terminée garde sa mise et la suivante en tire une nouvelle, différente des deux côtés.
    assert.deepEqual(final.blackjack.hand.offer, before.offer);
    assert.notEqual(final.blackjack.offer.win, before.offer.win);
    assert.notEqual(final.blackjack.offer.loss, before.offer.loss);
  });
}

test('relance les deux événements pour 400 pièces et refuse un solde insuffisant', t => {
  const { game, read } = setup(t, cardDraws([0, 0, 0, 0], []), 405);
  const { token, offer } = read().blackjack;
  assert.equal(game.playBlackjack(id, 'reroll', token), 303);
  assert.equal(game.playBlackjack(id, 'reroll', token), 409);
  const state = read();
  assert.notEqual(state.blackjack.offer.win, offer.win);
  assert.notEqual(state.blackjack.offer.loss, offer.loss);
  assert.equal(state.balance, 5);
  assert.equal(game.playBlackjack(id, 'reroll', state.blackjack.token), 409);
  assert.deepEqual(read().blackjack, state.blackjack);
});

test('reprend la main et sa mise après redémarrage et ne rend la carte cachée qu’à la fin', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'roberto-blackjack-'));
  const configuration = {
    port: 0, cataloguePath: new URL('fixtures/expositions.json', import.meta.url),
    databasePath: join(dir, 'partie.sqlite'), startingBalance: 100, initialWork: false, now: () => 0,
    blackjackRandom: cardDraws([0, 0], [9, 5, 12, 22, 18], [0, 0])
  };
  let server = await startServer(configuration);
  const close = () => new Promise(resolve => server.close(resolve));
  t.after(async () => {
    if (server.listening) await close();
    await rm(dir, { recursive: true, force: true });
  });
  const base = () => `http://127.0.0.1:${server.address().port}`;
  const initial = await fetch(base() + '/musee');
  const headers = { Cookie: initial.headers.get('set-cookie').split(';')[0] };
  const tokenOf = html => html.match(/name="tour" value="([^"]+)"/)[1];
  const get = () => fetch(base() + '/musee', { headers }).then(response => response.text());
  const post = (coup, tour) => fetch(base() + '/musee/blackjack', {
    method: 'POST', headers, body: new URLSearchParams({ coup, tour }), redirect: 'manual'
  });
  const deal = await post('deal', tokenOf(await initial.text()));
  assert.equal(deal.status, 303);
  assert.equal(deal.headers.get('location'), '/musee#fenetre-blackjack');
  const playing = await get();
  assert.match(playing, /Carte cachée/);
  assert.doesNotMatch(playing, /10 de cœur/);
  await close();
  server = await startServer(configuration);
  const resumed = await get();
  assert.equal(tokenOf(resumed), tokenOf(playing));
  assert.match(resumed, /Baisse du prix d’une zone/);
  const outcomes = await Promise.all([
    post('stand', tokenOf(resumed)), post('stand', tokenOf(resumed))
  ]);
  assert.deepEqual(outcomes.map(response => response.status).sort(), [303, 409]);
  const result = await get();
  assert.match(result, /data-outcome="win"/);
  assert.match(result, /10 de cœur/);
  assert.match(result, /Nouvelle mise pour la prochaine partie/);
});
