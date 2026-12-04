import { randomUUID } from 'node:crypto';
import { entrance, exhibitions, footprint, key, layout } from './grid.js';

// Mini-jeu de Pingu (S3.1). Le navigateur anime l’attaque ; le serveur valide chaque coup,
// applique la pénalité une seule fois par cible et par attaque, et date le blocage de l’élément touché.
//
// Choix provisoires en attendant l’arbitrage H4 :
// - le solde est divisé par deux et arrondi à l’inférieur ;
// - seule une case de salle achetée peut être reverrouillée ; l’œuvre qui l’occupe retourne en réserve,
//   comme toute œuvre devenue inaccessible ;
// - l’horloge et le revenu sont seulement bloqués, sans autre effet ;
// - le zoom imposé dure le temps du blocage, puis l’écran revient au zoom choisi par le joueur.
//
// Demande de l’équipe du 4 décembre 2026 : Pingu ne s’arrête pas de lui-même. L’attaque continue
// jusqu’au clic du joueur, ou jusqu’à ce qu’il ne reste qu’une invention, que Pingu ne prend jamais.

const statusTargets = ['balance', 'clock', 'income', 'zoom'];

export function attackActive(state, time, config) {
  const attack = state.pinguAttack;
  return Boolean(attack && attack.endedAt === undefined &&
    time < (attack.lastStrikeAt ?? attack.startedAt) + config.idleSeconds * 1000);
}

export function activeBlocks(state, time) {
  return (state.pinguBlocks ?? []).filter(block => block.until > time);
}

// Cases interdites au placement et à l’achat tant que le blocage dure.
export function blockedCells(state, time) {
  return new Set(activeBlocks(state, time).flatMap(block => (block.cells ?? []).map(key)));
}

function parseTarget(target) {
  if (statusTargets.includes(target)) return { kind: target };
  const work = /^work:([\w-]{1,80})$/.exec(target);
  if (work) return { kind: 'work', id: work[1] };
  const cell = /^cell:(-?\d{1,6}),(-?\d{1,6})$/.exec(target);
  if (cell) return { kind: 'cell', cell: { x: Number(cell[1]), y: Number(cell[2]) } };
  return null;
}

// Retire les placements devenus inaccessibles : l’œuvre reste débloquée et revient en réserve.
function keepAccessible(state, catalogue) {
  const { accessible } = exhibitions(layout(state), state.placements, catalogue);
  const ids = new Set(accessible.map(work => work.entry.id));
  state.placements = state.placements.filter(work => ids.has(work.id));
}

const effects = {
  balance(state) {
    if (state.balance === null) return null;
    state.balance = Math.floor(state.balance / 2);
    return { cells: [] };
  },
  clock: () => ({ cells: [] }),
  income: state => state.balance === null ? null : { cells: [] },
  zoom: () => ({ cells: [] }),
  work(state, { id }, catalogue) {
    if (state.unlocked.length <= 1) return null;
    const placement = state.placements.find(work => work.id === id);
    const entry = catalogue.byId.get(id);
    if (!placement || !entry) return null;
    state.placements = state.placements.filter(work => work.id !== id);
    state.unlocked = state.unlocked.filter(workId => workId !== id);
    return { cells: footprint(entry, placement) };
  },
  cell(state, { cell }, catalogue) {
    const map = layout(state);
    const index = state.purchasedTiles.findIndex(tile => key(tile) === key(cell));
    if (index < 0 || map.corridorCells.has(key(cell)) || key(cell) === key(entrance)) return null;
    state.purchasedTiles.splice(index, 1);
    // L’œuvre posée sur la case retourne en réserve.
    state.placements = state.placements.filter(work => {
      const entry = catalogue.byId.get(work.id);
      return !entry || !footprint(entry, work).some(covered => key(covered) === key(cell));
    });
    keepAccessible(state, catalogue);
    return { cells: [cell] };
  }
};

export function pinguAction(state, { action, token, target }, { config, catalogue, time }) {
  if (state.balance === null) return false;
  const active = attackActive(state, time, config);
  if (action === 'start') {
    if (active) return false;
    state.pinguAttack = { token: randomUUID(), startedAt: time, strikes: [] };
    return true;
  }
  const attack = state.pinguAttack;
  if (!active || attack.token !== token) return false;
  if (action === 'stop') {
    attack.endedAt = time;
    return true;
  }
  if (action !== 'strike' || typeof target !== 'string') return false;
  const parsed = parseTarget(target);
  if (!parsed) return false;
  if (activeBlocks(state, time).some(block => block.target === target)) return false;
  const effect = effects[parsed.kind](state, parsed, catalogue);
  if (!effect) return false;
  attack.strikes.push(target);
  attack.lastStrikeAt = time;
  // Il ne reste qu’une invention : Pingu se calme de lui-même.
  if (state.unlocked.length <= 1) attack.endedAt = time;
  state.pinguBlocks = [...activeBlocks(state, time),
    { target, until: time + config.blockSeconds * 1000, ...(effect.cells.length ? { cells: effect.cells } : {}) }];
  return true;
}
