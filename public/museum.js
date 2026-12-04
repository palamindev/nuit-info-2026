// Interface de gestion du musée : grille plein écran, fenêtres flottantes, actions à la souris.
// Les formulaires restent envoyés au serveur, qui valide chaque action, puis la page met à jour ses régions.
document.documentElement.classList.add('js');

const game = document.querySelector('[data-game]');
const map = game.querySelector('[data-map]');
const pollInterval = Number(game.dataset.pollInterval);
const zoomLevels = [24, 32, 48, 64, 80, 96];
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let zCounter = 20;
let placing = null;
let pendingPosts = 0;
let revision = 0;
let suppressUntil = 0;
// Après un glisser, le clic émis au relâchement ne doit déclencher aucune action.
const suppressClick = () => { suppressUntil = performance.now() + 80; };
document.addEventListener('click', event => {
  if (performance.now() < suppressUntil) {
    event.preventDefault();
    event.stopPropagation();
  }
}, { capture: true });

// ---------------------------------------------------------------------------
// Messages et échanges avec le serveur.
// ---------------------------------------------------------------------------
// Les messages restent rares et discrets : un même texte n’est jamais empilé, et deux au plus sont visibles.
function toast(message, kind = 'info') {
  const list = $('[data-toasts]');
  const same = $$('.toast', list).find(item => item.textContent === message);
  same?.remove();
  const item = document.createElement('p');
  item.className = `toast ${kind}`;
  item.textContent = message;
  list.append(item);
  $$('.toast', list).slice(0, -2).forEach(old => old.remove());
  setTimeout(() => item.classList.add('leaving'), 2400);
  setTimeout(() => item.remove(), 2800);
}

function applyRegions(doc) {
  clearAnomalyEffects();
  for (const next of doc.querySelectorAll('[data-region]')) {
    const name = next.dataset.region;
    const current = document.querySelector(`[data-region="${name}"]`);
    if (!current) continue;
    if (name === 'anomaly') {
      current.dataset.active = next.dataset.active;
      readAnomaly(current);
      continue;
    }
    if (name === 'pingu') {
      const visit = (current.dataset.inspectedAt ?? '') !== (next.dataset.inspectedAt ?? '');
      if (!visit && (current.classList.contains('open') || current.innerHTML === next.innerHTML)) continue;
      current.replaceWith(document.importNode(next, true));
      setupPingu(visit);
      continue;
    }
    if (current.innerHTML === next.innerHTML && current.className === next.className) continue;
    const fresh = document.importNode(next, true);
    // Un volet déplié (règles des bonus, chances de la roue) le reste après l’actualisation.
    const folds = $$('details', fresh);
    $$('details', current).forEach((fold, index) => { if (folds[index]) folds[index].open = fold.open; });
    const starsHadFocus = name === 'hud' && document.activeElement?.matches('[data-stars]');
    current.replaceWith(fresh);
    if (starsHadFocus) $('[data-stars]', fresh)?.focus({ preventScroll: true });
  }
  refreshFilters();
}

async function send(action, fields) {
  pendingPosts++;
  revision++;
  try {
    const response = await fetch(action, {
      method: 'POST', body: new URLSearchParams(fields), headers: { Accept: 'text/html' }
    });
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (!response.ok) {
      toast($('main p', doc)?.textContent ?? 'Action refusée.', 'error');
      return null;
    }
    applyRegions(doc);
    return doc;
  } catch {
    toast('Le musée ne répond pas. Réessayez dans un instant.', 'error');
    return null;
  } finally {
    pendingPosts--;
    revision++;
  }
}

const balance = () => Number($('[data-balance]')?.dataset.value ?? 0);

// ---------------------------------------------------------------------------
// Fenêtres flottantes.
// ---------------------------------------------------------------------------
function focusWindow(win) {
  win.style.zIndex = ++zCounter;
}

// Un seul menu à la fois : ouvrir une fenêtre ferme les autres, la discussion de Pingu et les bulles.
function closeMenus(except) {
  $$('.window.open').forEach(other => { if (other !== except) closeWindow(other); });
  chat?.npc.classList.remove('open');
  closePopover();
  closeReveal();
}

function openWindow(win) {
  closeMenus(win);
  win.classList.add('open');
  focusWindow(win);
  return win;
}

function clampWindow(win) {
  const top = parseFloat(win.style.top) || 0;
  const limit = innerHeight - win.offsetHeight - 96;
  if (top > limit) win.style.top = `${Math.max(64, limit)}px`;
}

const casinoWindows = ['casino', 'roue', 'blackjack'];

function closeWindow(win, restoreFocus = false) {
  const wasOpen = win.classList.contains('open');
  win.classList.remove('open');
  if (win.hasAttribute('data-remote-window')) win.remove();
  if (wasOpen && restoreFocus && casinoWindows.includes(win.dataset.window)) {
    $('.toolbar [data-open="casino"]')?.focus({ preventScroll: true });
  }
  // À la fermeture du guide, une ouverture en attente (la première invention) prend le relais.
  if (wasOpen && win.dataset.window === 'aide') setTimeout(playReveal, 150);
}

function remoteWindow(url, key = url) {
  let win = $(`[data-remote-window][data-key="${CSS.escape(key)}"]`);
  if (!win) {
    win = $('[data-window-template]').content.firstElementChild.cloneNode(true);
    win.removeAttribute('id');
    win.dataset.key = key;
    game.append(win);
  }
  const body = $('.window-body', win);
  body.innerHTML = '<p class="loading">Chargement…</p>';
  openWindow(win);
  load(url, win);
  return win;
}

async function load(url, win) {
  const body = $('.window-body', win);
  try {
    const response = await fetch(url, { headers: { Accept: 'text/html' } });
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const main = $('main', doc);
    const title = $('h1', main);
    $('h2', win).textContent = title?.textContent ?? 'Fiche';
    title?.remove();
    $('.back-link', main)?.remove();
    $$('a[href^="http"]', main).forEach(link => { link.target = '_blank'; link.rel = 'noopener'; });
    body.replaceChildren(...main.childNodes);
    const id = url.match(/^\/expositions\/([a-z0-9-]+)$/)?.[1];
    const vitrine = $('.vitrine img', body);
    if (vitrine) $('.window-bar img', win).src = vitrine.src;
    if (id) addWorkActions(body, id);
    clampWindow(win);
  } catch {
    body.innerHTML = '<p>La fiche n’a pas pu être chargée.</p>';
  }
}

function addWorkActions(body, id) {
  const card = $(`[data-place="${CSS.escape(id)}"]`);
  if (!card) return;
  const actions = document.createElement('p');
  actions.className = 'window-actions';
  const placed = $(`[data-work="${CSS.escape(id)}"]`);
  actions.innerHTML = `<button type="button" class="primary">${placed ? 'Déplacer l’œuvre' : 'Placer dans le musée'}</button>`;
  actions.firstElementChild.addEventListener('click', () => startPlacing(card));
  body.prepend(actions);
}

function setupDrag() {
  let drag = null;
  document.addEventListener('pointerdown', event => {
    const bar = event.target.closest('[data-drag]');
    const win = event.target.closest('.window');
    if (win) focusWindow(win);
    if (!bar || event.target.closest('a, button') || event.button !== 0) return;
    const rect = win.getBoundingClientRect();
    drag = { win, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    bar.setPointerCapture(event.pointerId);
  });
  document.addEventListener('pointermove', event => {
    if (!drag) return;
    const { win, dx, dy } = drag;
    win.style.left = `${Math.min(innerWidth - 80, Math.max(-win.offsetWidth + 80, event.clientX - dx))}px`;
    win.style.top = `${Math.min(innerHeight - 40, Math.max(0, event.clientY - dy))}px`;
  });
  document.addEventListener('pointerup', () => { drag = null; });
}

// ---------------------------------------------------------------------------
// Horloge du musée : même calcul que src/clock.js, avancé chaque seconde entre deux actualisations.
// Ouvert de openingHour à closingHour ; à la fermeture, la journée suivante commence aussitôt.
// ---------------------------------------------------------------------------
const clockDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function tickClock() {
  const pill = $('[data-clock]');
  if (!pill) return;
  pill.dataset.clientAt ??= Date.now();
  const { startedAt, startDate, serverNow, hourMs, opening, closing, clientAt } = pill.dataset;
  const now = Number(serverNow) + Date.now() - Number(clientAt);
  const minutes = Math.max(0, Math.floor((now - Number(startedAt)) / Number(hourMs) * 60));
  const dayLength = (closing - opening) * 60;
  const minuteOfDay = opening * 60 + minutes % dayLength;
  const [year, month, day] = startDate.split('-').map(Number);
  const date = clockDate.format(new Date(Date.UTC(year, month - 1, day + Math.floor(minutes / dayLength))));
  const time = `${String(Math.floor(minuteOfDay / 60)).padStart(2, '0')}:${String(minuteOfDay % 60).padStart(2, '0')}`;
  const dateText = $('[data-clock-date]', pill);
  const timeText = $('[data-clock-time]', pill);
  if (dateText.textContent !== date) dateText.textContent = date;
  if (timeText.textContent !== time) timeText.textContent = time;
}

// ---------------------------------------------------------------------------
// Carte : zoom, déplacement à la souris et recentrage.
// ---------------------------------------------------------------------------
let zoom = Number(localStorage.getItem('roberto-zoom')) || 64;

function setZoom(next, anchor) {
  const value = zoomLevels.reduce((best, level) => Math.abs(level - next) < Math.abs(best - next) ? level : best);
  const rect = map.getBoundingClientRect();
  const point = anchor ?? { x: rect.width / 2, y: rect.height / 2 };
  const ratio = value / zoom;
  // Origine = coin de la première case : la marge intérieure de la grille ne grandit pas avec le zoom,
  // seule la partie en cases doit être mise à l’échelle pour garder le point sous la souris.
  const grid = $('.museum-grid');
  const style = getComputedStyle(grid);
  const gridRect = grid.getBoundingClientRect();
  const originX = gridRect.left - rect.left + map.scrollLeft + grid.clientLeft + parseFloat(style.paddingLeft);
  const originY = gridRect.top - rect.top + map.scrollTop + grid.clientTop + parseFloat(style.paddingTop);
  const contentX = map.scrollLeft + point.x - originX;
  const contentY = map.scrollTop + point.y - originY;
  zoom = value;
  game.style.setProperty('--cell', `${value}px`);
  localStorage.setItem('roberto-zoom', value);
  map.scrollLeft = contentX * ratio + originX - point.x;
  map.scrollTop = contentY * ratio + originY - point.y;
}

function center() {
  const door = $('.cell.door') ?? $('.museum-grid');
  const grid = $('.museum-grid');
  map.scrollLeft = grid.offsetLeft + door.offsetLeft + door.offsetWidth / 2 - map.clientWidth / 2;
  map.scrollTop = grid.offsetTop + door.offsetTop - map.clientHeight / 3;
}

function setupMap() {
  game.style.setProperty('--cell', `${zoom}px`);
  requestAnimationFrame(center);
  $$('[data-zoom]').forEach(button => button.addEventListener('click', () => {
    const step = Number(button.dataset.zoom);
    if (!step) return center();
    const index = zoomLevels.indexOf(zoom);
    setZoom(zoomLevels[Math.min(zoomLevels.length - 1, Math.max(0, index + step))]);
  }));
  map.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = map.getBoundingClientRect();
    const index = zoomLevels.indexOf(zoom);
    const next = zoomLevels[Math.min(zoomLevels.length - 1, Math.max(0, index + (event.deltaY < 0 ? 1 : -1)))];
    if (next !== zoom) setZoom(next, { x: event.clientX - rect.left, y: event.clientY - rect.top });
  }, { passive: false });

  let pan = null;
  map.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || placing || event.target.closest('[data-place], .work')) return;
    if (event.button !== 0 && event.button !== 1) return;
    pan = { x: event.clientX, y: event.clientY, left: map.scrollLeft, top: map.scrollTop, moved: false };
  });
  addEventListener('pointermove', event => {
    if (!pan) return;
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) < 4) return;
    pan.moved = true;
    map.classList.add('panning');
    map.scrollLeft = pan.left - dx;
    map.scrollTop = pan.top - dy;
  });
  addEventListener('pointerup', () => {
    if (pan?.moved) suppressClick();
    pan = null;
    map.classList.remove('panning');
  });
}

// ---------------------------------------------------------------------------
// Placement des œuvres : clic puis clic, ou glisser-déposer depuis la réserve ou la grille.
// ---------------------------------------------------------------------------
function cellAt(x, y) {
  return $(`.cell[data-x="${x}"][data-y="${y}"]`);
}

function check(anchor) {
  const cells = placing.footprint.map(offset => cellAt(anchor.x + offset.x, anchor.y + offset.y));
  const room = cells[0]?.dataset.room;
  const valid = room !== undefined && cells.every(cell => cell && cell.dataset.room === room &&
    !cell.classList.contains('threshold') &&
    (!cell.dataset.occupant || cell.dataset.occupant === placing.id));
  return { cells, valid };
}

function showGhost(cell) {
  const ghost = $('[data-ghost]');
  if (!cell || cell.dataset.x === undefined) {
    ghost.hidden = true;
    placing.anchor = null;
    return;
  }
  const anchor = { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
  placing.anchor = anchor;
  const grid = $('.museum-grid');
  const left = Number(grid.dataset.left);
  const top = Number(grid.dataset.top);
  const xs = placing.footprint.map(offset => anchor.x + offset.x);
  const ys = placing.footprint.map(offset => anchor.y + offset.y);
  const { valid } = check(anchor);
  ghost.hidden = false;
  ghost.classList.toggle('invalid', !valid);
  ghost.style.gridColumn = `${Math.min(...xs) - left + 1} / span ${Math.max(...xs) - Math.min(...xs) + 1}`;
  ghost.style.gridRow = `${Math.min(...ys) - top + 1} / span ${Math.max(...ys) - Math.min(...ys) + 1}`;
  ghost.innerHTML = `<img src="/sprites/${placing.sprite}" alt="">`;
  ghost.title = valid ? 'Cliquer pour poser' : 'Emplacement impossible';
}

function startPlacing(source, dragging = false) {
  const card = source.matches('[data-place]') ? source : $(`[data-place="${CSS.escape(source.dataset.work)}"]`);
  if (!card) return;
  placing = {
    id: card.dataset.place, title: card.dataset.title, sprite: card.dataset.sprite,
    footprint: JSON.parse(card.dataset.footprint), dragging, anchor: null
  };
  game.classList.add('placing');
  if (dragging) game.classList.add('dragging');
  $$(`[data-work="${CSS.escape(placing.id)}"]`).forEach(work => work.classList.add('moving'));
  const bar = $('[data-placing-bar]');
  bar.hidden = false;
  bar.innerHTML = `<img src="/sprites/${placing.sprite}" alt=""> <span>Placer « ${placing.title} » ·
    ${dragging ? 'relâchez sur une salle' : 'cliquez sur une case d’une salle'}</span>
    <button type="button" data-cancel>Annuler</button>`;
  $('[data-cancel]', bar).addEventListener('click', stopPlacing);
}

function stopPlacing() {
  if (!placing) return;
  placing = null;
  game.classList.remove('placing', 'dragging');
  $$('.work.moving').forEach(work => work.classList.remove('moving'));
  $('[data-ghost]').hidden = true;
  $('[data-placing-bar]').hidden = true;
}

async function drop() {
  if (!placing?.anchor) return stopPlacing();
  const { id, title, anchor } = placing;
  if (!check(anchor).valid) {
    toast('Choisissez des cases libres dans une même salle, hors couloir et hors seuil.', 'error');
    if (placing.dragging) stopPlacing();
    return;
  }
  stopPlacing();
  if (await send('/musee/placements', { oeuvre: id, case: `${anchor.x},${anchor.y}` })) {
    const work = $(`.work[data-work="${CSS.escape(id)}"]`);
    work?.classList.add('just-placed');
  }
}

function setupPlacement() {
  let press = null;
  document.addEventListener('pointerdown', event => {
    if (placing || event.button !== 0) return;
    const source = event.target.closest('[data-place], .work');
    if (!source) return;
    press = { source, x: event.clientX, y: event.clientY };
  });
  document.addEventListener('pointermove', event => {
    if (press && !placing && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) {
      startPlacing(press.source, true);
    }
    if (!placing) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    showGhost(target?.closest('.museum-grid .cell'));
  });
  document.addEventListener('pointerup', event => {
    const wasDragging = placing?.dragging;
    press = null;
    if (wasDragging) {
      suppressClick();
      drop();
    }
  });
  map.addEventListener('click', event => {
    if (!placing || placing.dragging) return;
    event.preventDefault();
    event.stopPropagation();
    drop();
  }, { capture: true });
  document.addEventListener('contextmenu', event => {
    if (!placing) return;
    event.preventDefault();
    stopPlacing();
  });
}

// ---------------------------------------------------------------------------
// Achat de cases, coffres et filtres de la réserve.
// ---------------------------------------------------------------------------
function workMenu(work) {
  closeMenus();
  const title = work.getAttribute('aria-label');
  const pop = document.createElement('div');
  pop.className = 'popover work-menu';
  pop.innerHTML = `<p class="work-menu-title"><img src="${$('img', work).src}" alt=""> <strong></strong></p>
    <p class="window-actions"><button type="button" class="primary" data-move>✥ Déplacer</button>
    <button type="button" data-show>Voir la fiche</button></p>`;
  $('strong', pop).textContent = title;
  game.append(pop);
  placePopover(pop, work);
  $('[data-move]', pop).addEventListener('click', () => {
    closePopover();
    startPlacing(work);
  });
  $('[data-show]', pop).addEventListener('click', () => {
    closePopover();
    remoteWindow(work.getAttribute('href'), 'fiche');
  });
  $('[data-move]', pop).focus();
}

function placePopover(pop, anchor) {
  const rect = anchor.getBoundingClientRect();
  pop.style.left = `${Math.min(innerWidth - pop.offsetWidth - 8, Math.max(8, rect.left + rect.width / 2 - pop.offsetWidth / 2))}px`;
  pop.style.top = `${rect.top > pop.offsetHeight + 80 ? rect.top - pop.offsetHeight - 8 : rect.bottom + 8}px`;
}

async function buyChest(form) {
  const price = Number(form.dataset.price);
  if (balance() < price) return toast(`Il vous faut ${price} pièces pour ce coffre.`, 'error');
  const button = $('button', form);
  button.disabled = true;
  const done = await send(form.action, new FormData(form));
  button.disabled = false;
  if (done) playReveal();
}

// ---------------------------------------------------------------------------
// Ouverture d’un coffre au centre de l’écran : le coffre tremble, s’ouvre, puis les œuvres apparaissent.
// Chaque ouverture porte un identifiant : elle n’est jouée qu’une fois, même après un rechargement.
// ---------------------------------------------------------------------------
const revealKey = 'roberto-ouverture';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function playReveal() {
  const box = $('[data-region="opening"]');
  const id = box?.dataset.opening;
  if (!id || localStorage.getItem(revealKey) === id || $('[data-window="aide"].open')) return;
  localStorage.setItem(revealKey, id);
  stopPlacing();
  closeMenus();
  box.classList.remove('opened');
  box.classList.add('open');
  $('[data-reveal-close]', box)?.focus({ preventScroll: true });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ($('.reveal-closed', box) && !reduce) await wait(1000);
  box.classList.add('opened');
}

function closeReveal() {
  $('.chest-reveal.open')?.classList.remove('open', 'opened');
}

// ---------------------------------------------------------------------------
// Guide du musée : l’histoire puis une page par fonctionnalité.
// ---------------------------------------------------------------------------
const guideKey = 'roberto-guide';
let helpIndex = 0;

function showHelpPage(index) {
  const win = $('[data-window="aide"]');
  const pages = $$('[data-help-page]', win);
  helpIndex = Math.max(0, Math.min(pages.length - 1, index));
  pages.forEach((page, position) => { page.hidden = position !== helpIndex; });
  $$('[data-help-go]', win).forEach((dot, position) => dot.setAttribute('aria-current', String(position === helpIndex)));
  $('[data-help-step="-1"]', win).disabled = helpIndex === 0;
  $('[data-help-step="1"]', win).textContent = helpIndex === pages.length - 1 ? 'Commencer ▸' : 'Suivant ▸';
  $('.help-body', win).scrollTop = 0;
}

function openHelp(index = 0) {
  localStorage.setItem(guideKey, '1');
  stopPlacing();
  const win = openWindow($('[data-window="aide"]'));
  showHelpPage(index);
  $('[data-help-step="1"]', win).focus({ preventScroll: true });
}

function stepHelp(step) {
  const last = $$('[data-help-page]').length - 1;
  if (step > 0 && helpIndex === last) return closeWindow($('[data-window="aide"]'));
  showHelpPage(helpIndex + step);
}

function resetGame(form) {
  if (!confirm('Recommencer la partie ? Le solde, les cases achetées et les œuvres seront effacés.')) return;
  for (const key of [guideKey, revealKey, 'roberto-pingu']) localStorage.removeItem(key);
  form.submit();
}

function closePopover() {
  $('.popover')?.remove();
}

function buyPopover(form) {
  closeMenus();
  const price = Number(form.dataset.price);
  const enough = balance() >= price;
  const pop = document.createElement('div');
  pop.className = 'popover';
  pop.innerHTML = `<p><strong>Agrandir le musée</strong><br>Case (${form.dataset.x}, ${form.dataset.y})</p>
    <p class="price-line"><img src="/sprites/icone-piece.png" alt="Prix"> ${price} pièces</p>
    ${enough ? '' : '<p class="warning">Solde insuffisant.</p>'}
    <p class="window-actions"><button type="button" class="primary" data-confirm ${enough ? '' : 'disabled'}>Acheter</button>
    <button type="button" data-dismiss>Annuler</button></p>`;
  game.append(pop);
  placePopover(pop, form);
  $('[data-dismiss]', pop).addEventListener('click', closePopover);
  $('[data-confirm]', pop).addEventListener('click', async () => {
    closePopover();
    await send(form.action, new FormData(form));
  });
  $('[data-confirm]', pop).focus();
}

let filter = 'tout';
let search = '';
const normalize = value => value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '');

function refreshFilters() {
  $$('[data-filter]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.filter === filter)));
  const field = $('[data-reserve-search]');
  if (field && field.value !== search) field.value = search;
  const query = normalize(search.trim());
  $$('[data-card]').forEach(card => {
    card.hidden = (filter !== 'tout' && card.dataset.status !== filter) ||
      !normalize($('[data-place]', card).dataset.title).includes(query);
  });
  showAnomaly();
}

let activeAnomaly = null;
let anomalyTimer;
let anomalyBusy = false;
let restoreEffects = [];

function clearAnomalyEffects() {
  for (const restore of restoreEffects) restore();
  restoreEffects = [];
}

function readAnomaly(marker) {
  clearTimeout(anomalyTimer);
  activeAnomaly = JSON.parse(marker.dataset.active);
  if (activeAnomaly) anomalyTimer = setTimeout(() => {
    activeAnomaly = null;
    clearAnomalyEffects();
  }, activeAnomaly.remaining);
}

function showAnomaly() {
  clearAnomalyEffects();
  if (!activeAnomaly || placing) return;

  function mark(element) {
    const description = element.getAttribute('aria-description');
    element.dataset.anomalyTarget = '';
    element.setAttribute('aria-description', 'Affichage inhabituel. Activez pour signaler cette anomalie.');
    restoreEffects.push(() => {
      delete element.dataset.anomalyTarget;
      if (description === null) element.removeAttribute('aria-description');
      else element.setAttribute('aria-description', description);
    });
  }
  function replaceImage(target, src) {
    const img = $('img', target);
    const original = img.getAttribute('src');
    img.src = src;
    mark(target);
    restoreEffects.push(() => { img.setAttribute('src', original); });
  }
  switch (activeAnomaly.kind) {
    case 'stars': {
      const target = $('[data-stars]');
      const normal = $('.rating', target);
      const extra = $('[data-false-stars]', target);
      const title = target.title;
      mark(target);
      normal.hidden = true;
      extra.hidden = false;
      target.title = 'Note de Pingu en direct · 7 / 5 étoiles';
      restoreEffects.push(() => { normal.hidden = false; extra.hidden = true; target.title = title; });
      break;
    }
    case 'text': {
      const text = $('[data-glitch-text]');
      const target = text.closest('.hud-title');
      mark(target);
      target.setAttribute('role', 'button');
      target.tabIndex = 0;
      text.classList.add('mirrored');
      restoreEffects.push(() => {
        target.removeAttribute('role');
        target.removeAttribute('tabindex');
        text.classList.remove('mirrored');
      });
      break;
    }
    case 'swap':
      for (const [id, file] of activeAnomaly.swap) {
        const work = $(`.work[data-work="${CSS.escape(id)}"]`);
        if (work) replaceImage(work, `/sprites/${file}`);
      }
      break;
    case 'search': {
      if (!search.trim()) break;
      const visible = $$('[data-card]:not([hidden]) [data-place]');
      if (new Set(visible.map(card => card.dataset.sprite)).size < 2) break;
      const reference = visible[0].dataset.sprite;
      for (const card of visible) replaceImage(card, `/sprites/${reference}`);
      break;
    }
  }
}

async function reportAnomaly() {
  if (!activeAnomaly || anomalyBusy) return;
  anomalyBusy = true;
  const { kind: type, slot: occurrence } = activeAnomaly;
  const doc = await send('/musee/anomalies', { type, occurrence });
  if (doc) toast('Anomalie signalée. Des pièces ont été créditées.', 'success');
  anomalyBusy = false;
}

// La roue tourne de plusieurs tours depuis sa position actuelle, puis s’arrête sur le secteur tiré.
let wheelTurn = null;

async function playWheel(form) {
  if (form.dataset.busy) return;
  form.dataset.busy = 'true';
  const button = $('button', form);
  button.disabled = true;
  const spinning = form.action.endsWith('/roue');
  const before = Number($('[data-wheel-angle]')?.dataset.wheelAngle ?? 0);
  const doc = await send(form.action, new FormData(form));
  delete form.dataset.busy;
  button.disabled = false;
  if (!doc || !spinning) return;
  const wheel = $('[data-wheel-angle]');
  const disc = $('.wheel-disc', wheel);
  const result = $('[data-wheel-result]');
  if (!disc) return;
  const target = Number(wheel.dataset.wheelAngle);
  const from = wheelTurn ?? before;
  const to = from + 360 * 4 + ((target - from) % 360 + 360) % 360;
  wheelTurn = to;
  const spinButton = $('.wheel-spin button');
  disc.style.transition = 'none';
  disc.style.transform = `rotate(${from}deg)`;
  result?.classList.add('waiting');
  if (spinButton) spinButton.disabled = true;
  void disc.offsetWidth;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  disc.style.transition = reduce ? 'none' : 'transform 2.6s cubic-bezier(.15, .85, .25, 1)';
  disc.style.transform = `rotate(${to}deg)`;
  await new Promise(resolve => setTimeout(resolve, reduce ? 0 : 2650));
  result?.classList.remove('waiting');
  result?.classList.add('reveal');
  if (spinButton) {
    spinButton.disabled = false;
    spinButton.focus();
  }
  // Un coffre gagné à la roue s’ouvre au centre de l’écran, une fois la roue arrêtée.
  if ($('[data-region="opening"]')?.dataset.opening !== localStorage.getItem(revealKey)) {
    await wait(reduce ? 0 : 700);
    playReveal();
  }
}

// Blackjack : le serveur renvoie la table entière ; le script n’anime que ce qui a changé.
const tableCards = (panel, side) => $$(`[data-hand="${side}"] .playing-card`, panel);

function tableSnapshot(panel) {
  return {
    player: tableCards(panel, 'player').length,
    covered: Boolean($('[data-covered]', panel)),
    stakes: $('.blackjack-stakes', panel)?.textContent.replace(/\s+/g, ' ')
  };
}

function animateTable(panel, before, move) {
  const player = tableCards(panel, 'player');
  const dealer = tableCards(panel, 'dealer');
  const steps = [];
  if (move === 'deal') {
    // Distribution alternée : joueur, croupier, joueur, croupier.
    for (let index = 0; index < Math.max(player.length, dealer.length); index++) {
      if (player[index]) steps.push([player[index], 'dealt']);
      if (dealer[index]) steps.push([dealer[index], 'dealt']);
    }
  } else {
    player.slice(before.player).forEach(card => steps.push([card, 'dealt']));
    if (before.covered && !$('[data-covered]', panel)) {
      if (dealer[1]) steps.push([dealer[1], 'flipped']);
      dealer.slice(2).forEach(card => steps.push([card, 'dealt']));
    }
  }
  const pace = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .28;
  steps.forEach(([card, kind], index) => {
    card.classList.add(kind);
    card.style.setProperty('--delay', `${index * pace}s`);
  });
  $('.blackjack-table', panel)?.style.setProperty('--result-delay', `${steps.length * pace + .1}s`);
  const stakes = $('.blackjack-stakes', panel);
  if (stakes && before.stakes !== stakes.textContent.replace(/\s+/g, ' ')) stakes.classList.add('changed');
}

async function playBlackjack(form, button) {
  const panel = form.closest('.window');
  if (!button || panel.dataset.busy) return;
  const fields = new FormData(form, button);
  const opening = $('[data-region="opening"]')?.dataset.opening;
  panel.dataset.busy = 'true';
  const before = tableSnapshot(panel);
  const buttons = $$('[data-blackjack-action] button', panel);
  buttons.forEach(control => { control.disabled = true; });
  const done = await send(form.action, fields);
  delete panel.dataset.busy;
  buttons.forEach(control => { control.disabled = false; });
  if (!done) return button.focus();
  animateTable(panel, before, button.value);
  if ($('[data-region="opening"]')?.dataset.opening !== opening) return playReveal();
  if (panel.classList.contains('open')) {
    const next = $('[data-blackjack-action] button[value="' + button.value + '"]', panel) ??
      $('.blackjack-table button', panel);
    next?.focus({ preventScroll: true });
  }
}

// ---------------------------------------------------------------------------
// Pingu : discussion de PNJ en bulles successives.
// ---------------------------------------------------------------------------
let chat = null;

function setupPingu(fresh = false) {
  const npc = $('[data-region="pingu"]');
  const lines = $$('.npc-log > li', npc);
  const seen = localStorage.getItem('roberto-pingu') ?? '';
  const stamp = npc.dataset.inspectedAt ?? '';
  chat = { npc, lines, index: 0 };
  lines.forEach(line => { line.hidden = true; });
  const isNew = stamp && stamp !== seen;
  $('.npc-alert', npc).hidden = !isNew;
  if (fresh || isNew) {
    // Pingu attend que le joueur ait fini son action en cours pour prendre la parole.
    if (!placing && !$('.window.open') && !$('.popover')) talk();
  }
}

function talk() {
  const { npc, lines } = chat;
  closeMenus();
  npc.classList.add('open');
  focusWindow(npc);
  $('.npc-alert', npc).hidden = true;
  if (npc.dataset.inspectedAt) localStorage.setItem('roberto-pingu', npc.dataset.inspectedAt);
  lines.forEach(line => { line.hidden = true; });
  $$('.npc-log > .extra', npc).forEach(line => line.remove());
  chat.index = 0;
  $('[data-npc-choices]', npc).replaceChildren();
  next();
}

function next() {
  const { npc, lines } = chat;
  const line = lines[chat.index++];
  if (line) {
    line.hidden = false;
    line.classList.remove('typing');
    void line.offsetWidth;
    line.classList.add('typing');
    line.scrollIntoView({ block: 'nearest' });
  }
  const choices = $('[data-npc-choices]', npc);
  if (chat.index < lines.length) {
    choices.innerHTML = '<button type="button" data-say="next">Continuer ▸</button>';
    return;
  }
  const report = lines.filter(item => item.dataset.score !== undefined);
  choices.innerHTML = `${report.length ? '<button type="button" data-say="tip">Comment améliorer ma note ?</button>' : ''}
    <button type="button" data-say="replay">Pouvez-vous répéter ?</button>
    <button type="button" data-say="bye">Merci Pingu !</button>`;
}

function reply(kind) {
  const { npc, lines } = chat;
  const log = $('.npc-log', npc);
  if (kind === 'next') return next();
  if (kind === 'replay') return talk();
  if (kind === 'bye') {
    npc.classList.remove('open');
    return;
  }
  const weakest = lines.filter(line => line.dataset.score !== undefined)
    .sort((a, b) => Number(a.dataset.score) - Number(b.dataset.score))[0];
  const question = document.createElement('li');
  question.className = 'speech player extra';
  question.textContent = 'Comment améliorer ma note ?';
  const answer = document.createElement('li');
  answer.className = 'speech typing extra';
  answer.textContent = `Votre point faible : ${$('strong', weakest).textContent.toLowerCase()}. ${weakest.dataset.tip}`;
  log.append(question, answer);
  answer.scrollIntoView({ block: 'nearest' });
}

// ---------------------------------------------------------------------------
// Délégation des clics et du clavier.
// ---------------------------------------------------------------------------
function setupEvents() {
  document.addEventListener('input', event => {
    if (!event.target.matches('[data-reserve-search]')) return;
    search = event.target.value;
    refreshFilters();
  });
  document.addEventListener('click', event => {
    const target = event.target;
    if (!target.closest('.popover, [data-buy], .museum-grid .work')) closePopover();
    if (target.closest('[data-anomaly-target]') && !placing) {
      event.preventDefault();
      return reportAnomaly();
    }

    if (target.closest('[data-reveal-close]') || target.matches('.chest-reveal.open')) {
      event.preventDefault();
      return closeReveal();
    }
    if (target.closest('[data-help-step]')) return stepHelp(Number(target.closest('[data-help-step]').dataset.helpStep));
    if (target.closest('[data-help-go]')) return showHelpPage(Number(target.closest('[data-help-go]').dataset.helpGo));
    const opener = target.closest('[data-open]');
    if (opener?.dataset.open === 'aide') {
      event.preventDefault();
      const win = $('[data-window="aide"]');
      return win.classList.contains('open') ? closeWindow(win) : openHelp();
    }
    if (opener) {
      event.preventDefault();
      const win = $(`[data-window="${opener.dataset.open}"]`);
      if (win.classList.contains('open') && Number(win.style.zIndex) === zCounter) return closeWindow(win, true);
      openWindow(win);
      if (casinoWindows.includes(opener.dataset.open)) $('.window-body a', win)?.focus();
      return;
    }
    const close = target.closest('[data-close]');
    if (close) {
      event.preventDefault();
      return closeWindow(close.closest('.window'), true);
    }
    if (target.closest('[data-npc-open], [data-npc-toggle]')) {
      event.preventDefault();
      const open = chat.npc.classList.contains('open');
      return open && target.closest('[data-npc-toggle]') ? chat.npc.classList.remove('open') : talk();
    }
    if (target.closest('[data-npc-close]')) return chat.npc.classList.remove('open');
    const say = target.closest('[data-say]');
    if (say) return reply(say.dataset.say);
    if (target.closest('.npc-log') && chat.index < chat.lines.length) return next();

    const remote = target.closest('[data-remote]');
    if (remote) {
      event.preventDefault();
      return remoteWindow(remote.getAttribute('href'));
    }
    const card = target.closest('[data-place]');
    if (card) {
      event.preventDefault();
      return startPlacing(card);
    }
    const work = target.closest('.museum-grid .work');
    if (work && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      return workMenu(work);
    }
    const link = target.closest('a[href^="/expositions/"]');
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      return remoteWindow(link.getAttribute('href'), 'fiche');
    }
    const tab = target.closest('[data-filter]');
    if (tab) {
      filter = tab.dataset.filter;
      return refreshFilters();
    }
  });

  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.matches('[data-blackjack-action]')) {
      event.preventDefault();
      return playBlackjack(form, event.submitter);
    }
    if (form.matches('[data-wheel-action]')) {
      event.preventDefault();
      return playWheel(form);
    }
    if (form.matches('[data-buy]')) {
      event.preventDefault();
      return buyPopover(form);
    }
    if (form.matches('[data-shop]')) {
      event.preventDefault();
      return buyChest(form);
    }
    if (form.matches('[data-reset]')) {
      event.preventDefault();
      return resetGame(form);
    }
  });

  document.addEventListener('keydown', event => {
    if (['Enter', ' '].includes(event.key) && event.target.matches('.hud-title[data-anomaly-target]')) {
      event.preventDefault();
      return reportAnomaly();
    }
    if (event.key !== 'Escape') return;
    if ($('.chest-reveal.open')) return closeReveal();
    if (placing) return stopPlacing();
    if ($('.popover')) return closePopover();
    const top = $$('.window.open').sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
    if (top) return closeWindow(top, true);
    chat.npc.classList.remove('open');
  });
}

// ---------------------------------------------------------------------------
// Actualisation du solde, du revenu et de l’inspection.
// ---------------------------------------------------------------------------
async function poll() {
  try {
    if (document.hidden || pendingPosts) return;
    const previousRevision = revision;
    const response = await fetch('/musee/etat', { headers: { Accept: 'text/html' } });
    if (!response.ok) return;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (revision !== previousRevision) return;
    const before = balance();
    applyRegions(doc);
    const gained = balance() - before;
    if (gained > 0) {
      const pill = $('[data-balance]');
      pill.dataset.gain = `+${gained}`;
      pill.classList.remove('gain');
      void pill.offsetWidth;
      pill.classList.add('gain');
    }
  } catch {
    // Le prochain passage rattrape le solde après une coupure réseau.
  } finally {
    setTimeout(poll, pollInterval);
  }
}

setupMap();
tickClock();
// Une minute du musée dure 0,5 s par défaut : un rafraîchissement au quart de seconde n’en saute aucune.
setInterval(tickClock, 250);
setupDrag();
setupPlacement();
setupEvents();
setupPingu();
readAnomaly($('[data-region="anomaly"]'));
refreshFilters();
const initial = location.hash.match(/^#fenetre-(\w+)$/)?.[1];
if (location.hash) history.replaceState(null, '', location.pathname);
// Première visite : le guide s’ouvre d’abord ; la première invention s’affiche à sa fermeture.
if (!localStorage.getItem(guideKey) || initial === 'aide') openHelp();
else if (initial && $(`[data-window="${initial}"]`)) openWindow($(`[data-window="${initial}"]`));
else playReveal();
if (pollInterval > 0) setTimeout(poll, pollInterval);
