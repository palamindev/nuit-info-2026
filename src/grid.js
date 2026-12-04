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

function findCorridors(tiles) {
  const corridors = [];
  for (const axis of ['x', 'y']) {
    const across = axis === 'x' ? 'y' : 'x';
    const offset = (cell, along, side) => ({
      [axis]: cell[axis] + along,
      [across]: cell[across] + side
    });
    const has = (cell, along, side) => tiles.has(key(offset(cell, along, side)));
    const narrow = cell => has(cell, 0, 0) && has(cell, 0, 1) &&
      !has(cell, 0, -1) && !has(cell, 0, 2);

    for (const start of tiles.values()) {
      if (!narrow(start) || narrow(offset(start, -1, 0))) continue;
      if (!has(start, -1, 0) || !has(start, -1, 1)) continue;
      const cells = [];
      let end = start;
      while (narrow(end)) {
        cells.push(end, offset(end, 0, 1));
        end = offset(end, 1, 0);
      }
      if (has(end, 0, 0) && has(end, 0, 1)) {
        corridors.push({ cells, ends: [offset(start, -1, 0), end] });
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
