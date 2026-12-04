export const key = ({ x, y }) => `${x},${y}`;
export const entrance = { x: 2, y: 0 };

export function neighbors({ x, y }) {
  return [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }];
}

function walk(start, available) {
  if (!available(start)) return [];
  const cells = [start];
  const seen = new Set([key(start)]);
  for (const cell of cells) {
    for (const next of neighbors(cell)) {
      if (!seen.has(key(next)) && available(next)) {
        seen.add(key(next));
        cells.push(next);
      }
    }
  }
  return cells;
}

// Cette recherche tourne à chaque lecture de la partie, donc à chaque actualisation de l’écran.
// Les tests de voisinage ne construisent que la clé de la case, sans objet intermédiaire :
// les cases ne sont créées que pour les couloirs trouvés.
function findCorridors(tiles) {
  const corridors = [];
  for (const horizontal of [true, false]) {
    const at = (cell, along, side) => horizontal
      ? { x: cell.x + along, y: cell.y + side } : { x: cell.x + side, y: cell.y + along };
    const has = (cell, along, side) => tiles.has(horizontal
      ? `${cell.x + along},${cell.y + side}` : `${cell.x + side},${cell.y + along}`);
    const narrow = (cell, along) => has(cell, along, 0) && has(cell, along, 1) &&
      !has(cell, along, -1) && !has(cell, along, 2);

    for (const start of tiles.values()) {
      if (!narrow(start, 0) || narrow(start, -1)) continue;
      if (!has(start, -1, 0) || !has(start, -1, 1)) continue;
      const cells = [];
      let along = 0;
      while (narrow(start, along)) {
        cells.push(at(start, along, 0), at(start, along, 1));
        along++;
      }
      if (has(start, along, 0) && has(start, along, 1)) {
        corridors.push({ cells, ends: [at(start, -1, 0), at(start, along, 0)] });
      }
    }
  }
  return corridors;
}

export function layout({ initialSize, purchasedTiles }) {
  const tiles = new Map(purchasedTiles.map(cell => [key(cell), cell]));
  for (let y = 0; y < initialSize; y++) {
    for (let x = 0; x < initialSize; x++) tiles.set(key({ x, y }), { x, y });
  }
  const corridors = findCorridors(tiles);
  const corridorCells = new Set(corridors.flatMap(({ cells }) => cells.map(key)));
  const roomByTile = new Map();
  let roomCount = 0;
  for (const [id, tile] of tiles) {
    if (corridorCells.has(id) || roomByTile.has(id)) continue;
    for (const cell of walk(tile, next => tiles.has(key(next)) && !corridorCells.has(key(next)))) {
      roomByTile.set(key(cell), roomCount);
    }
    roomCount++;
  }
  for (const corridor of corridors) {
    corridor.rooms = corridor.ends.map(cell => roomByTile.get(key(cell)));
  }
  const locked = new Map();
  for (const tile of tiles.values()) {
    for (const cell of neighbors(tile)) {
      if (cell.y >= entrance.y && !tiles.has(key(cell))) locked.set(key(cell), cell);
    }
  }
  return { tiles, corridors, corridorCells, roomByTile, roomCount, locked };
}

export function footprint(entry, anchor) {
  return entry.footprint.map(({ x, y }) => ({ x: anchor.x + x, y: anchor.y + y }));
}

export function exhibitions(map, placements, catalogue) {
  const works = placements.flatMap(({ id, ...anchor }) => {
    const entry = catalogue.byId.get(id);
    if (!entry) return [];
    const cells = footprint(entry, anchor);
    const room = map.roomByTile.get(key(cells[0]));
    return [{ entry, anchor, cells, room }];
  });
  const occupied = new Set(works.flatMap(({ cells }) => cells.map(key)));
  const reachable = new Set(walk(entrance, cell => map.tiles.has(key(cell)) && !occupied.has(key(cell))).map(key));
  const accessible = works.filter(({ cells, room }) => room !== undefined &&
    cells.every(cell => map.roomByTile.get(key(cell)) === room) &&
    cells.some(cell => neighbors(cell).some(next => reachable.has(key(next)))));
  return { works, occupied, accessible };
}
