import { handValue } from './blackjack.js';
import { escapeHtml, sprite } from './html.js';
import { wheelLabels } from './wheel.js';
import { face } from './wheel-faces.js';

// Table de blackjack : tapis vert, cartes en pixel art (public/sprites/cartes/), mise en deux plaques.
// Ordre des cartes identique à src/blackjack.js et au générateur : carte = couleur × 13 + rang.
const ranks = ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi'];
const files = ['a', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'v', 'd', 'r'];
const suits = [['pique', 'pique'], ['coeur', 'cœur'], ['carreau', 'carreau'], ['trefle', 'trèfle']];
const outcomes = { win: 'Victoire !', loss: 'Défaite', tie: 'Égalité' };

const cardImage = (file, alt) =>
  `<img src="/sprites/cartes/${file}.png" alt="${escapeHtml(alt)}" width="20" height="28" draggable="false">`;

function card(value) {
  const rank = value % 13;
  const [file, name] = suits[Math.floor(value / 13)];
  return `<li class="playing-card">${cardImage(`carte-${file}-${files[rank]}`, `${ranks[rank]} de ${name}`)}</li>`;
}

function hand(side, label, values, covered = false) {
  const value = handValue(values);
  const status = values.length === 2 && value === 21 && !covered ? 'blackjack' : value > 21 ? 'bust' : '';
  const note = status === 'blackjack' ? ' · Blackjack !' : status === 'bust' ? ' · Sauté' : '';
  return `<section class="blackjack-hand" data-hand="${side}"${covered ? ' data-covered' : ''}>
    <h3>${label}<b class="hand-score${status ? ` ${status}` : ''}" title="Valeur de la main">${value}${covered ? '+?' : ''}</b>
      <span class="sr-only">${note}</span></h3>
    <ul class="playing-cards">${values.map(card).join('')}${covered
      ? `<li class="playing-card covered">${cardImage('carte-dos', 'Carte cachée')}</li>` : ''}</ul></section>`;
}

// Une plaque de mise : ce que la partie rapporte en cas de victoire ou coûte en cas de défaite.
export function stakePlaque(kind, event) {
  const { icon } = face(event);
  return `<div class="stake ${kind}"><small>${kind === 'win' ? 'Si vous gagnez' : 'Si vous perdez'}</small>
    <span>${sprite(icon)}<strong>${wheelLabels[event]}</strong></span></div>`;
}

// Retour au menu du casino depuis la roue ou le blackjack.
export const casinoBack = () =>
  `<a class="casino-back" href="#fenetre-casino" data-open="casino">${sprite('icone-casino.png')}<span>Casino</span></a>`;

export function blackjackPanel({ state, blackjack, wheel }) {
  const { offer, hand: current, token } = state.blackjack;
  const playing = current?.outcome === 'playing';
  const form = (buttons, className = 'blackjack-actions') =>
    `<form action="/musee/blackjack" method="post" class="${className}" data-blackjack-action>
      <input type="hidden" name="tour" value="${token}">${buttons}</form>`;
  const button = (move, label, style = 'primary', icon = '') =>
    `<button class="${style}" type="submit" name="coup" value="${move}">${icon}<span>${label}</span></button>`;
  const effect = current?.effect;
  const chooseWork = wheel.choices.length && effect?.event === 'choosePeriodWork'
    ? '<a class="primary" href="#fenetre-roue" data-open="roue">Choisir l’œuvre</a>' : '';
  const result = current && !playing ? `<div class="blackjack-result ${current.outcome}" data-blackjack-result
      data-outcome="${current.outcome}" role="status">
      <strong>${outcomes[current.outcome]}</strong>
      ${effect ? `<span class="result-effect ${effect.applied === false ? 'none' : face(effect.event).tone}">${sprite(face(effect.event).icon)}
        ${wheelLabels[effect.event]}${effect.applied === false ? ' · aucun effet applicable' : ''}</span>` : '<span>Aucun événement ne s’applique.</span>'}
      ${chooseWork}</div>` : '';
  const table = current
    ? `${hand('dealer', 'Croupier', playing ? current.dealer.slice(0, 1) : current.dealer, playing)}
      <p class="table-rule" aria-hidden="true">Le croupier tire jusqu’à 17</p>
      ${hand('player', 'Votre main', current.player)}`
    : `<div class="table-empty"><div class="deck" aria-hidden="true">${cardImage('carte-dos', '')}${cardImage('carte-dos', '')}${cardImage('carte-dos', '')}</div>
      <p>Approchez-vous de 21 sans le dépasser.<br>La partie est gratuite : seule la mise compte.</p></div>`;
  const actions = playing
    ? button('hit', 'Tirer', 'primary', '<i class="chip-mark" aria-hidden="true">+</i>') +
      button('stand', 'Rester', 'secondary', '<i class="chip-mark" aria-hidden="true">✋</i>')
    : button('deal', current ? 'Rejouer' : 'Distribuer', 'primary', '<i class="chip-mark" aria-hidden="true">♠</i>');
  return `${casinoBack()}
    <div class="blackjack-stakes" aria-label="Mise de la partie">
      ${current && !playing ? '<p class="stakes-note">Nouvelle mise pour la prochaine partie</p>' : ''}
      ${stakePlaque('win', offer.win)}${stakePlaque('loss', offer.loss)}
      ${playing ? '' : form(`<button class="secondary" type="submit" name="coup" value="reroll" title="Tirer une nouvelle mise pour ${blackjack.rerollPrice} pièces"><span>Changer la mise</span><span>${sprite('icone-piece.png', 'Prix')} ${blackjack.rerollPrice}</span></button>`, 'blackjack-reroll')}
    </div>
    <div class="blackjack-table${playing ? ' playing' : ''}">
      ${table}
      ${result}
      ${form(actions)}
    </div>
    <details class="blackjack-rules"><summary>Règles du blackjack</summary><p>Approchez-vous de 21 sans le dépasser. L’as vaut 1 ou 11 et les figures valent 10.
      Le croupier tire sous 17. Un as et une carte valant 10 dès la distribution forment un blackjack.
      Une égalité ne déclenche aucun événement.</p></details>`;
}
