// Outils communs aux scénarios de mesure de exhibitions (src/grid.js).
// Rien ici ne modifie le projet : on importe le code actuel et on le compare à une piste locale.
// Destination prévue : output/greenskill/essai-langage/ (remplacer PROJET par '../../../').
const PROJET = 'file:///C:/Users/yanng/Documents/Code/NuitInfo/';
const { entrance, exhibitions, key, layout, neighbors, footprint } = await import(`${PROJET}src/grid.js`);
const { loadCatalogue } = await import(`${PROJET}src/catalogue.js`);

export const catalogue = loadCatalogue();
const ids = catalogue.entries.map(entry => entry.id);

// Partie typique, relevée dans data/roberto.sqlite : grille 5 × 5, 10 cases achetées, 4 œuvres posées.
// Fin de partie : grille 20 × 20 (400 cases), 100 œuvres (tout le catalogue) en quinconce.
export function state(size) {
  if (size === 'typique') {
    const purchasedTiles = [];
    for (let x = 0; x < 5; x++) purchasedTiles.push({ x, y: 5 }, { x, y: 6 });
    const anchors = [{ x: 0, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 3 }, { x: 3, y: 5 }];
    return { initialSize: 5, purchasedTiles, placements: anchors.map((a, i) => ({ id: ids[i], ...a })) };
  }
  const purchasedTiles = [];
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (x >= 5 || y >= 5) purchasedTiles.push({ x, y });
  const placements = [];
  for (let y = 1; y < 20; y += 2) for (let x = 1; x < 20; x += 2) placements.push({ id: ids[placements.length], x, y });
  return { initialSize: 5, purchasedTiles, placements };
}

// Piste : même résultat, mais chaque clé de case n’est construite qu’une fois
// et le parcours depuis l’entrée travaille directement sur les clés.
export function exhibitionsPiste(map, placements, catalogue) {
  const works = [];
  const keysByWork = [];
  const occupied = new Set();
  for (const { id, ...anchor } of placements) {
    const entry = catalogue.byId.get(id);
    if (!entry) continue;
    const cells = footprint(entry, anchor);
    const keys = cells.map(key);
    works.push({ entry, anchor, cells, room: map.roomByTile.get(keys[0]) });
    keysByWork.push(keys);
    for (const k of keys) occupied.add(k);
  }
  const reachable = new Set();
  const start = key(entrance);
  if (map.tiles.has(start) && !occupied.has(start)) {
    reachable.add(start);
    const queue = [entrance];
    for (const cell of queue) {
      for (const next of neighbors(cell)) {
        const k = `${next.x},${next.y}`;
        if (!reachable.has(k) && map.tiles.has(k) && !occupied.has(k)) {
          reachable.add(k);
          queue.push(next);
        }
      }
    }
  }
  const accessible = works.filter(({ cells, room }, i) => room !== undefined &&
    keysByWork[i].every(k => map.roomByTile.get(k) === room) &&
    cells.some(cell => neighbors(cell).some(next => reachable.has(`${next.x},${next.y}`))));
  return { works, occupied, accessible };
}

export const variants = { actuel: exhibitions, piste: exhibitionsPiste };
export { key, layout };

// Résumé stable de la sortie, pour comparer les empreintes entre variantes.
export const digest = ({ works, occupied, accessible }) => ({
  works: works.map(({ entry, anchor, cells, room }) => [entry.id, key(anchor), cells.map(key).join(';'), room]),
  occupied: [...occupied],
  accessible: accessible.map(({ entry }) => entry.id)
});

// Fabrique un scénario pour banc.mjs.
// cible 'exhibitions' : l’appel seul, carte déjà calculée ;
// cible 'vue' : layout + exhibitions, ce que fait view() (game.js:57-58) à chaque requête ;
// cible 'pose' : view puis les deux appels supplémentaires de place() (game.js:170 et 175).
export function scenario(size, variant, cible = 'exhibitions') {
  const calls = Number(process.env.APPELS) || (size === 'typique' ? 20000 : 2000);
  const call = variants[variant];
  return {
    setup() {
      const s = state(size);
      return { s, map: layout(s) };
    },
    run({ s, map }) {
      let out;
      for (let i = 0; i < calls; i++) {
        if (cible === 'exhibitions') out = call(map, s.placements, catalogue);
        else if (cible === 'vue') out = call(layout(s), s.placements, catalogue);
        else {
          const m = layout(s);
          call(m, s.placements, catalogue);
          const others = s.placements.slice(1);
          call(m, others, catalogue);
          out = call(m, [...others, s.placements[0]], catalogue);
        }
      }
      return { calls, ...digest(out) };
    }
  };
}
