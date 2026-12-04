import { randomUUID } from 'node:crypto';

const wins = ['lowerZonePrice', 'unlockSetWork', 'freeSpin', 'freeChest', 'doubleBalance', 'incomeBoost', 'choosePeriodWork'];
const losses = ['loseWork', 'raiseZonePrice', 'incomePenalty', 'halveBalance', 'resetBalance'];
const pick = (options, random) => options[Math.floor(random() * options.length)];

export function newOffer(random, previous) {
  return {
    win: pick(wins.filter(event => event !== previous?.win), random),
    loss: pick(losses.filter(event => event !== previous?.loss), random)
  };
}

export function advanceBlackjack(table, action, random) {
  if (action === 'deal') {
    if (table.hand?.outcome === 'playing') return false;
    const deck = Array.from({ length: 52 }, (_, card) => card);
    table.hand = { deck, player: [], dealer: [], outcome: 'playing' };
    for (let count = 0; count < 2; count++) {
      draw(table.hand, 'player', random);
      draw(table.hand, 'dealer', random);
    }
    const playerHasBlackjack = handValue(table.hand.player) === 21;
    const dealerHasBlackjack = handValue(table.hand.dealer) === 21;
    if (playerHasBlackjack || dealerHasBlackjack) {
      table.hand.outcome = playerHasBlackjack === dealerHasBlackjack ? 'tie' : playerHasBlackjack ? 'win' : 'loss';
    }
  } else {
    const { hand } = table;
    if (hand?.outcome !== 'playing') return false;
    if (action === 'hit') draw(hand, 'player', random);
    const player = handValue(hand.player);
    if (player > 21) hand.outcome = 'loss';
    else if (action === 'stand' || player === 21) {
      while (dealerDraws(hand.dealer)) draw(hand, 'dealer', random);
      const dealer = handValue(hand.dealer);
      hand.outcome = dealer > 21 || player > dealer ? 'win' : player === dealer ? 'tie' : 'loss';
    }
  }
  return true;
}

function draw(hand, side, random) {
  const [card] = hand.deck.splice(Math.floor(random() * hand.deck.length), 1);
  hand[side].push(card);
}

export function handValue(cards) {
  const ranks = cards.map(card => card % 13 + 1);
  const total = ranks.reduce((sum, rank) => sum + Math.min(rank, 10), 0);
  return ranks.includes(1) && total <= 11 ? total + 10 : total;
}

export const dealerDraws = cards => handValue(cards) < 17;

export function createBlackjack(random) {
  return { token: randomUUID(), offer: newOffer(random) };
}
