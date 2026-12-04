import { entrance, key } from './grid.js';
import { escapeHtml, sprite } from './html.js';
import { wheelLabels } from './wheel.js';
import { blackjackPanel, casinoBack, stakePlaque } from './blackjack-view.js';
import { face } from './wheel-faces.js';
import { formatGameTime, gameTime } from './clock.js';
import { story } from './story.js';

// Écran de jeu : la grille occupe toute la page, les menus s’ouvrent en fenêtres flottantes.
// Sans JavaScript, les fenêtres s’ouvrent par leur ancre (:target) et les formulaires restent utilisables.

const rarityLabel = { commun: 'commun', rare: 'rare', legendaire: 'légendaire' };
const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const cellLabel = ({ x, y }) => `case (${x}, ${y})`;
const tips = {
  'Diversité des œuvres': 'Exposez des œuvres de décennies différentes.',
  'Multiplicateurs actifs': 'Réunissez au moins deux œuvres d’une même décennie dans une salle.',
  'Nombre d’œuvres': 'Placez davantage d’œuvres accessibles depuis l’entrée.',
  'Sets d’œuvres': 'Complétez des sets d’œuvres.',
  'Progression totale': 'Ouvrez des coffres et agrandissez le musée.'
};

function bounds(cells) {
  const xs = cells.map(cell => cell.x);
  const ys = cells.map(cell => cell.y);
  return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs) + 1,
    height: Math.max(...ys) - Math.min(...ys) + 1 };
}

export function starMeter(stars, max = 5) {
  const fill = Math.max(0, Math.min(max, stars)) / max * 100;
  const row = sprite('icone-etoile.png').repeat(max);
  return `<span class="stars" style="--fill:${fill.toFixed(1)}%" aria-hidden="true">
    <span class="stars-empty">${row}</span><span class="stars-full">${row}</span></span>`;
}

// Revenu affiché par heure du musée : le taux interne reste en pièces par seconde réelle.
const hourly = ({ clock }, value) => value * clock.config.secondsPerGameHour;

// Date et heure du musée, rendues par le serveur puis avancées chaque seconde par le script.
function clockPill({ clock, now }) {
  const { secondsPerGameHour, openingHour, closingHour } = clock.config;
  const { date, time } = formatGameTime(gameTime(clock, now, clock.config));
  return `<span class="hud-pill hud-clock" data-clock data-started-at="${clock.startedAt}" data-start-date="${clock.startDate}"
      data-server-now="${now}" data-hour-ms="${secondsPerGameHour * 1000}" data-opening="${openingHour}" data-closing="${closingHour}"
      title="Heure du musée · ouvert de ${openingHour} h à ${closingHour} h, la journée suivante commence dès la fermeture">
      ${sprite('icone-chronologie.png', 'Date et heure du musée')}<span class="clock-date" data-clock-date>${date}</span>
      <strong data-clock-time>${time}</strong></span>`;
}

function hud(view) {
  const { state, rate, evaluation } = view;
  const stars = evaluation.stars;
  const income = hourly(view, rate);
  return `<div class="hud-stats" data-region="hud">
    ${clockPill(view)}
    ${state.balance === null ? '' : `<span class="hud-pill" data-balance data-value="${state.balance}" title="Solde · ${state.balance} pièces">
        ${sprite('icone-piece.png', 'Solde')}<strong>${number.format(state.balance)}</strong></span>
      <a class="hud-pill" data-income href="#fenetre-bonus" data-open="bonus" title="Revenu · ${number.format(income)} pièce(s) par heure du musée · voir les bonus">
        ${sprite('icone-piece.png', 'Revenu')}<strong>+${number.format(income)}</strong><small>/h</small></a>`}
    <button type="button" class="hud-pill" data-stars data-npc-open title="Note de Pingu en direct · ${number.format(stars)} / 5 étoiles">
      <span class="rating">${starMeter(stars)}<strong>${number.format(stars)}</strong><span class="sr-only">étoiles sur 5</span></span>
      <span class="rating" data-false-stars hidden>${starMeter(7, 7)}<strong>7</strong><span class="sr-only">étoiles sur 5</span></span></button>
  </div>`;
}

function mapGrid({ state, map, exhibition, priceFor }) {
  const purchased = new Set(state.purchasedTiles.map(key));
  const cells = [...map.tiles.values(), ...map.locked.values()];
  const box = bounds([...cells, { ...entrance, y: -1 }]);
  const column = x => x - box.left + 1;
  const row = y => y - box.top + 1;
  const place = (cell, span = { width: 1, height: 1 }) =>
    `grid-column:${column(cell.x)} / span ${span.width};grid-row:${row(cell.y)} / span ${span.height}`;
  const occupant = new Map();
  for (const work of exhibition.works) for (const cell of work.cells) occupant.set(key(cell), work.entry.id);

  const top = [...map.tiles.values()].filter(cell => cell.y === entrance.y);
  const walls = top.map(cell => {
    const above = { x: cell.x, y: cell.y - 1 };
    if (cell.x === entrance.x) {
      return `<div class="cell door" style="${place(above)}" title="Entrée du musée">${sprite('porte-entree.png', 'Entrée')}</div>`;
    }
    const left = !map.tiles.has(key({ x: cell.x - 1, y: cell.y }));
    const right = !map.tiles.has(key({ x: cell.x + 1, y: cell.y }));
    const file = left ? 'mur-angle-gauche.png' : right ? 'mur-angle-droit.png' : 'mur.png';
    return `<div class="cell wall" style="${place(above)}">${sprite(file)}</div>`;
  });

  const tiles = cells.sort((a, b) => a.y - b.y || a.x - b.x).map(cell => {
    const id = key(cell);
    const coords = `data-x="${cell.x}" data-y="${cell.y}"`;
    if (map.locked.has(id)) {
      const price = priceFor(cell);
      if (price === null) {
        return `<div class="cell locked" ${coords} style="${place(cell)}" title="Case verrouillée · ${cellLabel(cell)}">
          ${sprite('case-verrouillee.png')}</div>`;
      }
      const label = `Acheter la ${cellLabel(cell)} pour ${price} pièces`;
      return `<form class="cell locked buyable" ${coords} data-price="${price}" style="${place(cell)}"
          action="/musee/cases" method="post" data-buy title="${label}">
        <input type="hidden" name="x" value="${cell.x}"><input type="hidden" name="y" value="${cell.y}">
        <button aria-label="${label}">${sprite('case-verrouillee.png')}<span class="price">${sprite('icone-piece.png')}${price}</span></button>
      </form>`;
    }
    const corridor = map.corridorCells.has(id);
    const room = map.roomByTile.get(id);
    const label = `${corridor ? 'Couloir' : `Salle ${room + 1}`} · ${cellLabel(cell)}`;
    const work = occupant.get(id);
    return `<div class="cell ${corridor ? 'corridor' : 'floor'}${id === key(entrance) ? ' threshold' : ''}" ${coords}
      ${corridor ? '' : `data-room="${room}"`}${purchased.has(id) ? ' data-purchased' : ''}${work ? ` data-occupant="${work}"` : ''} style="${place(cell)}" title="${label}"></div>`;
  });

  const accessible = new Set(exhibition.accessible.map(work => work.entry.id));
  const works = exhibition.works.map(({ entry, anchor, cells: covered }) => {
    const span = bounds(covered);
    const hidden = accessible.has(entry.id) ? '' : ' inaccessible';
    return `<a class="work${hidden}" href="/expositions/${entry.id}" aria-label="${escapeHtml(entry.title)}"
      data-work="${entry.id}" data-anchor="${anchor.x},${anchor.y}" style="${place({ x: span.left, y: span.top }, span)}"
      title="${escapeHtml(entry.title)}${hidden ? ' · inaccessible depuis l’entrée' : ''}">${sprite(entry.sprite)}</a>`;
  });

  return `<div class="museum-grid" data-region="grid"
      style="--cols:${box.width};--rows:${box.height}" data-left="${box.left}" data-top="${box.top}">
    ${walls.join('')}${tiles.join('')}${works.join('')}
    <div class="ghost" data-ghost hidden></div>
  </div>`;
}

function workTile(entry, status) {
  const label = `${entry.title} · ${entry.year} · ${status.label}`;
  return `<li class="tile" data-card="${entry.id}" data-status="${status.kind}">
    <button type="button" class="tile-sprite js-only" data-place="${entry.id}" data-title="${escapeHtml(entry.title)}"
      data-sprite="${entry.sprite}" data-footprint="${escapeHtml(JSON.stringify(entry.footprint))}"
      title="${escapeHtml(label)} · cliquer ou glisser pour placer" aria-label="Placer ${escapeHtml(label)}">
      ${sprite(entry.sprite)}${status.kind === 'exposee' ? '<span class="tile-flag" aria-hidden="true">✓</span>' : ''}</button>
    <a class="tile-sprite no-js-only" href="/expositions/${entry.id}" title="${escapeHtml(label)}">${sprite(entry.sprite, entry.title)}</a>
  </li>`;
}

function inventory({ state, map, exhibition }, catalogue) {
  const works = (state.unlocked ?? []).map(id => catalogue.byId.get(id)).filter(Boolean);
  const placed = new Map(exhibition.works.map(work => [work.entry.id, work.anchor]));
  const reserve = works.filter(entry => !placed.has(entry.id)).length;
  const cards = works.map(entry => workTile(entry, placed.has(entry.id)
    ? { kind: 'exposee', label: `exposée · ${cellLabel(placed.get(entry.id))}` }
    : { kind: 'reserve', label: 'en réserve' })).join('');
  const locations = [...map.tiles.values()]
    .filter(cell => map.roomByTile.has(key(cell)) && key(cell) !== key(entrance))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const body = works.length ? `
    <label class="reserve-search js-only">Rechercher une œuvre <input type="search" data-reserve-search></label>
    <div class="tabs js-only" role="group" aria-label="Filtrer les œuvres">
      <button type="button" class="tab" data-filter="tout" aria-pressed="true">Toutes · ${works.length}</button>
      <button type="button" class="tab" data-filter="reserve" aria-pressed="false">En réserve · ${reserve}</button>
      <button type="button" class="tab" data-filter="exposee" aria-pressed="false">Exposées · ${works.length - reserve}</button>
    </div>
    <p class="hint js-only">Cliquez sur une œuvre pour la placer, ou glissez-la sur une salle. ✓ : déjà exposée.</p>
    <ul class="tiles">${cards}</ul>
    <form class="placement no-js-only" action="/musee/placements" method="post">
      <label>Œuvre <select name="oeuvre">${works.map(entry =>
        `<option value="${entry.id}">${escapeHtml(entry.title)}</option>`).join('')}</select></label>
      <label>Emplacement <select name="case">${locations.map(cell =>
        `<option value="${key(cell)}">Salle ${map.roomByTile.get(key(cell)) + 1} · ${cellLabel(cell)}</option>`).join('')}</select></label>
      <button>Placer l’œuvre</button>
    </form>` : `<p class="empty">${sprite('socle-vide.png')} Aucune œuvre débloquée. Achetez un coffre dans la boutique pour remplir la réserve.</p>`;
  return { body, count: reserve };
}

// Ouverture d’un coffre au centre de l’écran. Le script la joue une seule fois par ouverture (data-opening) ;
// sans JavaScript, la redirection vers #ouverture l’affiche directement.
function chestReveal({ lastOpening }, catalogue) {
  if (!lastOpening) return '<section class="chest-reveal" id="ouverture" data-region="opening" hidden></section>';
  const { id = '', rarity, works, coins } = lastOpening;
  const entries = works.map(work => catalogue.byId.get(work)).filter(Boolean);
  const title = rarity ? `Coffre ${rarityLabel[rarity]} ouvert !` : 'Votre première invention !';
  const intro = rarity ? (entries.length ? 'La machine de Roberto a fourni :' : 'Rien de nouveau cette fois-ci.')
    : 'La machine de Roberto vous offre une première invention. Placez-la dans une salle pour l’exposer.';
  const chest = rarity
    ? `${sprite(`coffre-${rarity}-ferme.png`, '', 'reveal-closed')}${sprite(`coffre-${rarity}-ouvert.png`, '', 'reveal-open')}`
    : sprite(entries[0]?.sprite ?? 'socle-vide.png', '', 'reveal-open');
  const loot = entries.map((entry, index) => `<li style="--i:${index}">${sprite(entry.sprite)}
      <span><a href="/expositions/${entry.id}" data-fiche>${escapeHtml(entry.title)}</a><small>${entry.year}</small></span></li>`).join('');
  const bonus = coins ? `<li class="coins" style="--i:${entries.length}">${sprite('icone-piece.png')}
      <span>Doublons convertis en ${coins} pièces</span></li>` : '';
  return `<section class="chest-reveal rarity-${rarity ?? 'depart'}" id="ouverture" data-region="opening" data-opening="${escapeHtml(id)}"
      role="dialog" aria-modal="true" aria-labelledby="titre-ouverture">
    <div class="reveal-card">
      <div class="reveal-chest" aria-hidden="true"><span class="reveal-rays"></span>${chest}</div>
      <h2 id="titre-ouverture">${title}</h2>
      <p>${intro}</p>
      <ul class="reveal-loot">${loot}${bonus}</ul>
      <p class="reveal-actions"><a class="primary" href="#" data-reveal-close>Continuer</a>
        ${entries.length ? '<a class="secondary" href="#fenetre-reserve" data-open="reserve">Voir la réserve</a>' : ''}</p>
    </div>
  </section>`;
}

// Fenêtre d’aide : l’histoire puis une page par fonctionnalité. Affichée à la première visite, puis par le bouton ?.
function helpPages(withWheel, withEnquiry) {
  const page = (icon, title, body) => ({ icon, title, body });
  return [
    page('porte-entree.png', 'Le musée de Roberto', story.map(paragraph => `<p>${paragraph}</p>`).join('')),
    page('sol-salle.png', 'Votre musée', `<p>Le plan occupe tout l’écran. Les <strong>salles</strong> au parquet accueillent les œuvres,
      les <strong>couloirs</strong> en dalles relient les salles à l’entrée.</p>
      <p>Glissez le plan pour vous déplacer, utilisez la molette ou les boutons ${sprite('icone-zoom-plus.png')} ${sprite('icone-zoom-moins.png')} pour zoomer
      et ${sprite('icone-recentrer.png')} pour revenir à l’entrée.</p>
      <p>Cliquez sur une case ${sprite('case-verrouillee.png')} affichant un prix pour agrandir le musée.</p>`),
    page('icone-boutique.png', 'La boutique de coffres', `<p>La machine de Roberto fournit des coffres d’inventions contre des pièces.
      Un coffre acheté s’ouvre aussitôt et ses œuvres rejoignent la réserve.</p>
      <p>${sprite('coffre-commun-ferme.png')} ${sprite('coffre-rare-ferme.png')} ${sprite('coffre-legendaire-ferme.png')}
      Plus le coffre est rare, plus il contient d’œuvres. Une œuvre déjà obtenue est convertie en pièces.</p>`),
    page('icone-reserve.png', 'Exposer les œuvres', `<p>Ouvrez la <strong>réserve</strong>, puis cliquez sur une œuvre ou glissez-la sur une salle.</p>
      <p>Une œuvre exposée doit rester accessible depuis l’entrée. Cliquez sur une œuvre du plan pour la déplacer ou lire sa fiche.</p>`),
    page('icone-piece.png', 'Revenus et bonus', `<p>Chaque œuvre accessible rapporte des pièces chaque heure du musée.</p>
      <p>Réunissez des œuvres d’une même décennie dans une salle, complétez des décennies et des suites d’inventions
      pour multiplier vos revenus. La fenêtre ${sprite('icone-etoile.png')} <strong>Bonus</strong> détaille le calcul.</p>`),
    page('pnj-pingu.png', 'Pingu, le contrôleur', `<p>Pingu note votre musée de 0 à 5 étoiles. Chaque étoile augmente vos revenus.</p>
      <p>Il passe régulièrement inspecter les salles. Cliquez sur lui pour connaître sa note et ses conseils.</p>`),
    withWheel && page('icone-roue.png', 'Le casino', `<p>Ouvrez Casino pour jouer à la roue ou au blackjack. La roue offre coffres, œuvres, tours gratuits ou bonus…</p>
      <p>Mais elle peut aussi faire perdre des pièces ou une œuvre. À vous de jouer avec prudence.</p>`),
    page('icone-catalogue.png', 'Catalogue et chronologie', `<p>Le <strong>catalogue</strong> et la ${sprite('icone-chronologie.png')} <strong>chronologie</strong>
      rassemblent les œuvres découvertes. Les autres restent des silhouettes à découvrir.</p>
      ${withEnquiry ? '<p>Ouvrez l’œil : si quelque chose vous paraît impossible, la fenêtre <strong>Enquête</strong> vous dira quoi faire.</p>' : ''}
      <p>Bonne visite ! Le bouton ${sprite('icone-aide.png')} rouvre ce guide à tout moment.</p>`)
  ].filter(Boolean);
}

function helpWindow(withWheel, withEnquiry) {
  const pages = helpPages(withWheel, withEnquiry);
  const body = pages.map(({ icon, title, body }, index) => `<article class="help-page" data-help-page="${index}">
      <div class="help-art" aria-hidden="true">${sprite(icon)}</div>
      <h3>${title}</h3>${body}</article>`).join('');
  return `<section class="window help" id="fenetre-aide" data-window="aide" role="dialog" aria-modal="true" aria-labelledby="titre-aide">
    <header class="window-bar">${sprite('icone-aide.png')}<h2 id="titre-aide">Guide du musée</h2>
      <a class="window-close" href="#" data-close aria-label="Fermer">×</a></header>
    <div class="window-body help-body">${body}</div>
    <footer class="help-nav js-only">
      <button type="button" data-help-step="-1">◂ Précédent</button>
      <span class="help-dots">${pages.map((_, index) => `<button type="button" data-help-go="${index}" aria-label="Page ${index + 1}"></button>`).join('')}</span>
      <button type="button" class="primary" data-help-step="1">Suivant ▸</button>
    </footer>
    <form class="help-reset" action="/musee/reinitialiser" method="post" data-reset>
      <button type="submit">Recommencer la partie</button>
      <small>Efface la progression : solde, cases, œuvres et salles.</small>
    </form>
  </section>`;
}

function pingu({ state, automaticInspection, evaluation, pingu: raid }) {
  const { report } = state;
  const lines = [`<li class="speech">Bonjour ! Je suis Pingu, le contrôleur du musée.${report ? ' Voici mon rapport.' : ''}</li>`];
  if (!report) {
    lines.push(`<li class="speech">${automaticInspection ? 'Pingu passera inspecter le musée. En attendant, voici ma note en direct.'
      : 'Je note vos salles en direct pendant que vous composez vos expositions.'}</li>`);
  }
  for (const { label, score, comment } of evaluation.parts) {
    lines.push(`<li class="speech" data-score="${score}" data-tip="${escapeHtml(tips[label] ?? '')}">
      <strong>${label}</strong> ${starMeter(score, 1)} <span class="speech-score">${number.format(score)} / 1 · ${comment}</span></li>`);
  }
  lines.push(`<li class="speech final"><strong>${report ? 'Nouvelle note' : 'Note en direct'} · ${number.format(evaluation.stars)} / 5 étoiles</strong>
    ${starMeter(evaluation.stars)}<br>Cette note suit votre musée en direct et augmente vos revenus.</li>`);
  return `<aside class="npc" id="pingu" data-region="pingu" data-inspection
      ${report ? `data-inspected-at="${report.performedAt ?? ''}"` : ''} aria-label="Pingu, contrôleur du musée"
      ${state.balance === null ? '' : `data-raid="${escapeHtml(JSON.stringify(raid.config))}"`}
      ${raid.attack ? `data-attack-token="${raid.attack}"` : ''} data-inventions="${(state.unlocked ?? []).length}">
    <button type="button" class="npc-portrait" data-npc-toggle title="Parler à Pingu · pendant qu’il parle, un clic le met en colère" aria-label="Parler à Pingu">
      ${sprite('pnj-pingu.png')}<span class="npc-alert" hidden>!</span></button>
    <div class="npc-panel">
      <header class="npc-name">Pingu <small>contrôleur du musée</small>
        <button type="button" class="window-close js-only" data-npc-close aria-label="Fermer la discussion">×</button></header>
      <ol class="npc-log" role="log" aria-live="polite">${lines.join('')}</ol>
      <div class="npc-choices js-only" data-npc-choices></div>
    </div>
  </aside>`;
}

const factor = value => `×${number.format(value)}`;
// Les « périodes » du catalogue sont des décennies : annees-2020 ou 2020 s’affichent « années 2020 ».
const periodLabel = id => String(id).replace(/^(?:annees-)?(\d+)$/, 'années $1');
const effect = value => value > 1 ? 'up' : value < 1 ? 'down' : 'flat';

// Un facteur s’affiche en pourcentage (+20 %, −20 %) : plus parlant qu’un ×1,2 pour le joueur.
const percent = value => `${value < 1 ? '−' : '+'}${number.format(Math.abs(value - 1) * 100)} %`;

// Fenêtre des bonus : le revenu se lit comme la somme des salles, multipliée par les bonus du musée.
function bonusPanel(view) {
  const { rate, bonuses, incomeFactor } = view;
  const perHour = value => `${number.format(hourly(view, value))}/h`;
  const { rooms, subtotal, museumBonuses, multiplier, method, periodProgress, sequenceCount, samePeriodFactor,
    completePeriodFactor, samePeriodMinimum = 2, sequenceFactor, crowdingLimit, crowdingFactor, workPerSecond = 1 } = bonuses;
  const row = (badge, text, kind) =>
    `<li class="bonus ${kind}"><span class="factor">${badge}</span><span class="bonus-text">${text}</span></li>`;
  const ideas = [];

  const roomBlocks = rooms.map(room => {
    const items = [row(perHour(room.base), `${room.works} œuvre(s) accessible(s) × ${perHour(room.base / room.works)}`, 'flat')];
    for (const bonus of room.periodBonuses) {
      items.push(row(percent(bonus.factor), `sur les ${bonus.works} œuvres des ${periodLabel(bonus.period)} réunies ici`, effect(bonus.factor)));
    }
    if (room.crowding) {
      items.push(row(percent(room.crowding.factor), `salle encombrée : ${room.crowding.works} œuvres, ${room.crowding.limit} au maximum sans malus`, effect(room.crowding.factor)));
    }
    if (!room.periodBonuses.length) {
      for (const id of room.missing.slice(0, 2)) {
        ideas.push(row(percent(samePeriodFactor), `Salle ${room.room + 1} : ajoutez une autre œuvre des ${periodLabel(id)}`, 'hint'));
      }
    }
    return `<section class="bonus-room"><h4>Salle ${room.room + 1}<span>${perHour(room.total)}</span></h4><ul>${items.join('')}</ul></section>`;
  }).join('');

  const museumItems = museumBonuses.map(bonus => bonus.kind === 'stars'
    ? row(percent(bonus.factor), `Note de Pingu : ${number.format(bonus.stars)} / 5 étoile(s)`, effect(bonus.factor))
    : bonus.kind === 'period'
      ? row(percent(bonus.factor), `Décennie complète : ${periodLabel(bonus.id)}`, effect(bonus.factor))
      : row(percent(bonus.factor), `Suite d’inventions exposée : ${escapeHtml(bonus.id)}`, effect(bonus.factor)));
  if (incomeFactor !== 1) museumItems.push(row(percent(incomeFactor), 'Effet temporaire de la roue', effect(incomeFactor)));
  if (!museumBonuses.some(bonus => bonus.kind === 'period')) {
    const best = [...periodProgress].sort((a, b) => b.unlocked / b.total - a.unlocked / a.total)[0];
    if (best) ideas.push(row(percent(completePeriodFactor), `Débloquez toutes les œuvres des ${periodLabel(best.period)} (${best.unlocked} / ${best.total})`, 'hint'));
  }
  const totalFactor = multiplier * incomeFactor;

  const rules = [
    [percent(samePeriodFactor), `sur les œuvres d’une même décennie, à partir de ${samePeriodMinimum} dans une salle`],
    crowdingFactor && [percent(crowdingFactor), `sur toute la salle au-delà de ${crowdingLimit} œuvres`],
    sequenceCount && sequenceFactor && [percent(sequenceFactor), 'sur tout le musée pour une suite d’inventions exposée'],
    [percent(completePeriodFactor), 'sur tout le musée pour une décennie entièrement débloquée'],
    ['+10 %', 'sur tout le musée par étoile de Pingu']
  ].filter(Boolean).map(([badge, text]) => row(badge, text, badge.startsWith('−') ? 'down' : 'up'));

  return `<div class="bonus-formula">
      <span class="term"><small>Salles</small><strong>${perHour(subtotal)}</strong></span><b>×</b>
      <span class="term"><small>Bonus</small><strong>${factor(totalFactor)}</strong></span><b>=</b>
      <span class="term total"><small>Revenu</small><strong>${sprite('icone-piece.png')}${perHour(rate)}</strong></span>
    </div>
    <section class="bonus-step">
      <h3><b>1</b>Ce que rapporte chaque salle</h3>
      <p class="hint">Chaque œuvre accessible depuis l’entrée rapporte ${perHour(workPerSecond)}.</p>
      ${roomBlocks || '<p class="empty">Aucune œuvre accessible. Placez une œuvre dans une salle reliée à l’entrée.</p>'}
    </section>
    <section class="bonus-step">
      <h3><b>2</b>Bonus sur tout le musée<span>${factor(totalFactor)}</span></h3>
      <ul class="bonus-list">${museumItems.join('')}</ul>
    </section>
    ${ideas.length ? `<section class="bonus-step"><h3><b>+</b>Pour gagner plus</h3><ul class="bonus-list">${ideas.join('')}</ul></section>` : ''}
    <details class="bonus-rules"><summary>Comment sont calculés les bonus ?</summary>
      <ul class="bonus-list">${rules.join('')}</ul>
      <p class="hint">Les bonus ${method === 'add' ? 's’additionnent' : 'se multiplient entre eux'}. La discussion de Pingu détaille sa note.</p>
    </details>`;
}

function gameWindow(id, title, icon, body, extra = '') {
  return `<section class="window" id="fenetre-${id}" data-window="${id}" role="dialog" aria-labelledby="titre-${id}"${extra}>
    <header class="window-bar" data-drag>${sprite(icon)}<h2 id="titre-${id}">${title}</h2>
      <a class="window-close" href="#" data-close aria-label="Fermer">×</a></header>
    <div class="window-body" data-region="window-${id}">${body}</div>
  </section>`;
}

function shop({ chestOffers = {} }) {
  const offers = Object.entries(chestOffers).map(([rarity, { price, draws }]) =>
    `<form class="offer rarity-${rarity}" action="/musee/boutique" method="post" data-shop data-price="${price}">
      <input type="hidden" name="rarete" value="${rarity}">
      ${sprite(`coffre-${rarity}-ferme.png`, '', 'big')}
      <strong>Coffre ${rarityLabel[rarity]}</strong>
      <small>${draws} œuvre${draws > 1 ? 's' : ''} tirée${draws > 1 ? 's' : ''} au hasard</small>
      <button class="primary" title="Acheter le coffre ${rarityLabel[rarity]} pour ${price} pièces">
        ${sprite('icone-piece.png', 'Prix')}${price}</button>
    </form>`).join('');
  return `<p class="hint">La machine de Roberto fournit des coffres d’inventions contre de la monnaie du jeu.
    Les doublons sont convertis en pièces.</p><div class="offers">${offers}</div>`;
}

// Le catalogue du jeu ne révèle que les œuvres découvertes : les autres restent des silhouettes.
function collection(entries, unlocked, { withYear }) {
  const found = entries.filter(entry => unlocked.has(entry.id)).length;
  const items = entries.map(entry => unlocked.has(entry.id)
    ? `<li class="discovered">${sprite(entry.sprite)}<span>${withYear ? `${entry.year} · ` : ''}<a href="/expositions/${entry.id}" data-fiche>${escapeHtml(entry.title)}</a></span></li>`
    : `<li class="unknown" title="Œuvre à découvrir">${sprite(entry.sprite, '', 'silhouette')}<span>${withYear ? `${entry.year} · ` : ''}???</span></li>`).join('');
  return `<p class="progress-line"><strong>Découvertes · ${found} / ${entries.length}</strong>
      <span class="bar"><span style="width:${entries.length ? found / entries.length * 100 : 0}%"></span></span></p>
    <ul class="collection">${items}</ul>`;
}

// Couleurs de la palette des sprites, alternées d’un secteur à l’autre.
const wheelColors = ['#c94f4f', '#d9a336', '#3e7cb1', '#5e9e4a', '#7a5ca8', '#e08a3c'];
const fixed = value => Number(value.toFixed(2));
const polar = (radius, degrees) => {
  const radians = degrees * Math.PI / 180;
  return `${fixed(radius * Math.sin(radians))} ${fixed(-radius * Math.cos(radians))}`;
};

function wheelSegments(entries, total) {
  let end = 0;
  return entries.map(([event, { weight }], index) => {
    const start = end;
    end += 360 * weight / total;
    return { event, weight, start, end, middle: (start + end) / 2, span: end - start,
      color: wheelColors[index % wheelColors.length], ...face(event) };
  });
}

function wheelSvg(segments) {
  const radius = 88;
  const slices = segments.map(({ start, end, span, color }) => span >= 359.99
    ? `<circle r="${radius}" fill="${color}"/>`
    : `<path d="M0 0L${polar(radius, start)}A${radius} ${radius} 0 ${span > 180 ? 1 : 0} 1 ${polar(radius, end)}Z" fill="${color}"/>`).join('');
  const marks = segments.map(({ middle, span, icon, mark }) => {
    const size = Math.min(28, span * .9);
    const turn = `rotate(${fixed(middle)})`;
    const picture = span >= 16 ? `<image href="/sprites/${icon}" x="${fixed(-size / 2)}" y="${fixed(-50 - size / 2)}"
      width="${fixed(size)}" height="${fixed(size)}" transform="${turn}"/>` : '';
    const text = span >= 14 && mark ? `<text y="-76" transform="${turn}">${mark}</text>` : '';
    return picture + text;
  }).join('');
  const studs = Array.from({ length: 16 }, (_, index) =>
    `<rect x="-2.5" y="-97.5" width="5" height="5" transform="rotate(${index * 22.5})"/>`).join('');
  return `<svg class="wheel-svg" viewBox="-100 -100 200 200" aria-hidden="true">
    <circle class="wheel-rim" r="94"/>${slices}<g class="wheel-lines">${segments.map(({ start }) =>
      `<path d="M0 0L${polar(radius, start)}"/>`).join('')}</g>
    <g class="wheel-marks">${marks}</g><g class="wheel-studs">${studs}</g>
    <circle class="wheel-hub" r="13"/><rect class="wheel-hub-shine" x="-6" y="-8" width="4" height="4"/></svg>`;
}

function wheelPanel({ state, wheel }, catalogue) {
  const entries = Object.entries(wheel.events).filter(([, { weight }]) => weight > 0);
  const total = entries.reduce((sum, [, { weight }]) => sum + weight, 0);
  const segments = wheelSegments(entries, total);
  const last = state.lastSpin;
  const landed = segments.find(({ event }) => event === last?.event);
  const angle = landed ? fixed(-landed.middle) : 0;
  const legend = segments.map(({ event, weight, color, icon, tone }) =>
    `<li class="${tone}"><i style="background:${color}"></i>${sprite(icon)}<span>${wheelLabels[event]}</span>
      <small>${number.format(100 * weight / total)} %</small></li>`).join('');
  const workTitle = last?.work ? catalogue.byId.get(last.work)?.title : '';
  // Œuvre au choix : la roue tire une décennie, le joueur choisit ensuite l’une de ses œuvres encore verrouillées.
  const decade = state.wheelPeriod ? periodLabel(state.wheelPeriod) : '';
  const detail = last?.rarity ? `Coffre ${rarityLabel[last.rarity]} ouvert`
    : workTitle ? escapeHtml(workTitle)
    : last?.event === 'choosePeriodWork' && decade ? `Décennie tirée : ${decade}` : '';
  const result = last ? `<div class="wheel-result ${last.applied ? face(last.event).tone : 'none'}" data-wheel-result aria-live="polite">
      ${sprite(face(last.event).icon)}<p><strong>${wheelLabels[last.event]}</strong>
      <span>${[detail, last.applied ? '' : 'Aucun effet applicable'].filter(Boolean).join(' · ')}</span></p></div>` : '';
  const choices = wheel.choices.length ? `<form class="wheel-choice" action="/musee/roue/oeuvre" method="post" data-wheel-action>
    <label>Choisissez une œuvre des ${decade || 'décennies tirées'} à débloquer <select name="oeuvre">${wheel.choices.map(({ id, title }) =>
      `<option value="${id}">${escapeHtml(title)}</option>`).join('')}</select></label>
    <button class="primary" type="submit">Ajouter à la réserve</button></form>` : '';
  const free = state.freeSpins > 0;
  return `${casinoBack()}<div class="wheel-stage">
      <div class="wheel" data-wheel-angle="${angle}">
        <div class="wheel-disc" style="transform:rotate(${angle}deg)">${wheelSvg(segments)}</div>
        <svg class="wheel-pointer" viewBox="0 0 14 16" aria-hidden="true"><path d="M1 1H13V7L7 15L1 7Z"/><path class="shine" d="M3 3H6V6H3Z"/></svg>
      </div>
      ${result}
      <form class="wheel-spin" action="/musee/roue" method="post" data-wheel-action>
        <button class="primary" type="submit">${free
          ? `${sprite('icone-roue.png')}<span>Tour gratuit</span><b class="wheel-free">${state.freeSpins}</b>`
          : `${sprite('icone-piece.png')}<span>Tourner · ${wheel.spinPrice}</span>`}</button>
      </form>
    </div>
    ${choices}
    <p class="hint">Coffres, œuvres et bonus… mais aussi pièces ou œuvres perdues : la roue agit sur tout le musée.</p>
    <details class="wheel-odds"><summary>Chances de tirage</summary><ul class="wheel-legend">${legend}</ul></details>`;
}

// Menu du casino : une enseigne lumineuse puis une table par jeu, avec son prix et ce qui est en jeu.
function casinoPanel({ state, wheel }) {
  const free = state.freeSpins > 0;
  const { offer, hand } = state.blackjack ?? {};
  const playing = hand?.outcome === 'playing';
  const game = (id, icon, title, text, price, stakes, cta) => `<article class="casino-game casino-${id}">
      <div class="casino-art" aria-hidden="true">${sprite(icon)}</div>
      <h3>${title}</h3>
      <p>${text}</p>
      ${stakes}
      <p class="casino-price">${price}</p>
      <a class="primary casino-play" href="#fenetre-${id}" data-open="${id}">${cta} ▸</a>
    </article>`;
  // Chance de gain : part des poids de la roue portée par les issues favorables.
  const events = Object.entries(wheel.events).filter(([, { weight }]) => weight > 0);
  const total = events.reduce((sum, [, { weight }]) => sum + weight, 0);
  const gains = events.filter(([event]) => face(event).tone === 'gain').reduce((sum, [, { weight }]) => sum + weight, 0);
  const odds = total ? `<div class="casino-odds"><span class="stake win"><small>Gain</small><strong>${number.format(100 * gains / total)} %</strong></span>
      <span class="stake loss"><small>Perte</small><strong>${number.format(100 - 100 * gains / total)} %</strong></span></div>` : '';
  const wheelGame = game('roue', 'icone-roue.png', 'Roue de la fortune',
    `${events.length} issues : coffres, œuvres, tours gratuits… ou pertes.`,
    free ? `${sprite('icone-roue.png')} ${state.freeSpins} tour${state.freeSpins > 1 ? 's' : ''} gratuit${state.freeSpins > 1 ? 's' : ''}`
      : `${sprite('icone-piece.png')} ${wheel.spinPrice} pièces le tour`, odds, 'Tourner');
  const blackjackGame = offer ? game('blackjack', 'icone-blackjack.png', 'Blackjack',
    'Battez le croupier sans dépasser 21. Mise tirée au hasard.',
    `${sprite('icone-piece.png')} Partie gratuite`,
    `<div class="casino-stakes">${stakePlaque('win', offer.win)}${stakePlaque('loss', offer.loss)}</div>`,
    playing ? 'Reprendre la main' : 'Jouer') : '';
  return `<header class="casino-sign" aria-hidden="true"><span>Casino</span><small>de Roberto</small></header>
    <p class="casino-intro">Tentez votre chance avec la monnaie du musée. Chaque jeu agit sur tout le musée.</p>
    <div class="casino-games">${wheelGame}${blackjackGame}</div>`;
}

function toolbar(reserveCount, withWheel, withEnquiry) {
  const badge = count => count ? `<b class="badge">${count}</b>` : '';
  return `<nav class="toolbar" aria-label="Menus du musée" data-region="toolbar">
    <a class="tool" href="#fenetre-boutique" data-open="boutique">${sprite('icone-boutique.png')}<span>Boutique</span></a>
    ${withWheel ? `<a class="tool" href="#fenetre-casino" data-open="casino">${sprite('icone-casino.png')}<span>Casino</span></a>` : ''}
    <a class="tool" href="#fenetre-reserve" data-open="reserve">${sprite('icone-reserve.png')}<span>Réserve</span>${badge(reserveCount)}</a>
    <a class="tool" href="#fenetre-bonus" data-open="bonus">${sprite('icone-etoile.png')}<span>Bonus</span></a>
    <a class="tool" href="#fenetre-catalogue" data-open="catalogue">${sprite('icone-catalogue.png')}<span>Catalogue</span></a>
    <a class="tool" href="#fenetre-chronologie" data-open="chronologie">${sprite('icone-chronologie.png')}<span>Chronologie</span></a>
    ${withEnquiry ? `<a class="tool js-only" href="#fenetre-enquete" data-open="enquete">${sprite('icone-enquete.png')}<span>Enquête</span></a>` : ''}
  </nav>`;
}

export function museumStatus(view) {
  // Même conteneur que dans gameWindow : la mise à jour en direct garde les marges et le défilement de la fenêtre.
  return hud(view) + pingu(view) + `<div class="window-body" data-region="window-bonus">${bonusPanel(view)}</div>` +
    anomalyMarker(view) + pinguBlocks(view);
}

// Éléments que Pingu a cassés : le script les affiche en balises HTML jusqu’à la fin du blocage.
function pinguBlocks({ pingu: raid, now }) {
  return `<span hidden data-region="pingu-blocks" data-now="${now}" data-blocks="${escapeHtml(JSON.stringify(raid.blocks))}"></span>`;
}

function anomalyMarker({ anomaly }) {
  return `<span hidden data-region="anomaly" data-active="${escapeHtml(JSON.stringify(anomaly))}"></span>`;
}

export function museum(view, catalogue) {
  const { interval, rate, state, automaticInspection, enquiry } = view;
  const reserve = inventory(view, catalogue);
  const unlocked = new Set(state.unlocked ?? []);
  const withWheel = state.balance !== null;
  const poll = automaticInspection || withWheel && (rate > 0 || enquiry) ? interval : 0;
  return {
    title: 'Musée',
    layout: 'game',
    html: `<div class="game" data-game data-poll-interval="${poll}">
      <div class="map-scroll" data-map tabindex="0" role="region" aria-label="Plan du musée">${mapGrid(view)}</div>
      <header class="hud">
        <span class="hud-title">${sprite('porte-entree.png')}<span data-glitch-text>Musée de Roberto</span></span>
        ${hud(view)}
        <a class="hud-help" href="#fenetre-aide" data-open="aide" title="Guide du musée" aria-label="Ouvrir le guide du musée">${sprite('icone-aide.png')}</a>
      </header>
      <div class="zoom js-only" role="group" aria-label="Zoom">
        <button type="button" data-zoom="1" aria-label="Zoomer" title="Zoomer">${sprite('icone-zoom-plus.png')}</button>
        <button type="button" data-zoom="-1" aria-label="Dézoomer" title="Dézoomer">${sprite('icone-zoom-moins.png')}</button>
        <button type="button" data-zoom="0" aria-label="Recentrer sur l’entrée" title="Recentrer sur l’entrée">${sprite('icone-recentrer.png')}</button>
      </div>
      ${toolbar(reserve.count, withWheel, withWheel && enquiry)}
      ${withWheel ? `${gameWindow('casino', 'Casino', 'icone-casino.png', casinoPanel(view))}
        ${gameWindow('roue', 'Roue de la fortune', 'icone-roue.png', wheelPanel(view, catalogue))}
        ${gameWindow('blackjack', 'Blackjack', 'icone-blackjack.png', blackjackPanel(view))}` : ''}
      ${withWheel && enquiry ? gameWindow('enquete', 'Enquête', 'icone-enquete.png', `
        <p>Quatre anomalies se manifestent par intermittence. Si quelque chose vous paraît impossible, cliquez dessus avant que tout reprenne son apparence habituelle.</p>
        <p>Comparez ce que disent les affichages avec ce que vous voyez. Une fois plusieurs œuvres obtenues, observez aussi les salles et essayez la recherche dans la réserve.</p>`) : ''}
      ${gameWindow('reserve', 'Réserve des œuvres', 'icone-reserve.png', reserve.body)}
      ${gameWindow('bonus', 'Revenus et bonus', 'icone-etoile.png', bonusPanel(view))}
      ${gameWindow('boutique', 'Boutique de coffres', 'icone-boutique.png', shop(view))}
      ${gameWindow('catalogue', 'Catalogue des découvertes', 'icone-catalogue.png',
        collection(catalogue.entries, unlocked, { withYear: false }))}
      ${gameWindow('chronologie', 'Chronologie des découvertes', 'icone-chronologie.png',
        collection(catalogue.timeline, unlocked, { withYear: true }))}
      ${pingu(view)}
      ${anomalyMarker(view)}
      ${pinguBlocks(view)}
      ${helpWindow(withWheel, withWheel && enquiry)}
      ${chestReveal(state, catalogue)}
      <div class="placing-bar" data-placing-bar hidden></div>
      <div class="toasts" data-toasts aria-live="polite"></div>
      <template data-window-template>${gameWindow('fiche', 'Fiche', 'socle-vide.png', '', ' data-remote-window')}</template>
    </div>
    <script type="module" src="/museum.js"></script>`,
    text: []
  };
}
