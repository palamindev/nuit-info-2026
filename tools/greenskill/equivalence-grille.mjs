// Compare layout() d'une ancienne version de src/grid.js et de la version courante sur 2 000 grilles avec couloirs.
// git show 89e0601:src/grid.js > ancien-grid.mjs && node tools/greenskill/equivalence-grille.mjs ancien-grid.mjs
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [{ layout: before }, { layout: after }] = await Promise.all([
  import(pathToFileURL(resolve(process.argv[2])).href),
  import('../../src/grid.js')]);
let seed = 7; const rnd = n => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
const norm = m => JSON.stringify({ c: m.corridors.map(c => ({ cells: c.cells.map(({ x, y }) => `${x},${y}`), ends: c.ends.map(({ x, y }) => `${x},${y}`), rooms: c.rooms })),
  cc: [...m.corridorCells].sort(), rooms: [...m.roomByTile].sort(), n: m.roomCount, locked: [...m.locked.keys()].sort(), tiles: [...m.tiles.keys()].sort() });
let cases = 0, corridors = 0;
for (let t = 0; t < 2000; t++) {
  const set = new Map(); const add = (x, y) => { if (y >= 5 || x < 0 || x > 4) set.set(`${x},${y}`, { x, y }); };
  for (let s = 0; s < 1 + rnd(3); s++) {
    const len = 1 + rnd(4), w = 2 + rnd(2), bx = rnd(5), by = rnd(5);
    if (rnd(2)) { for (let a = 0; a < len; a++) for (let b = 0; b < w; b++) add(Math.min(bx, 3) + b, 5 + a); for (let a = 0; a < 3; a++) for (let b = -1; b < 3; b++) add(Math.min(bx, 3) + b, 5 + len + a); }
    else { for (let a = 0; a < len; a++) for (let b = 0; b < w; b++) add(5 + a, Math.min(by, 3) + b); for (let a = 0; a < 3; a++) for (let b = -1; b < 3; b++) add(5 + len + a, Math.min(by, 3) + b); }
  }
  for (let i = rnd(6); i > 0; i--) add(rnd(14) - 4, 5 + rnd(8));
  const tiles = [...set.values()];
  const a = before({ initialSize: 5, purchasedTiles: tiles }), b = after({ initialSize: 5, purchasedTiles: tiles });
  if (norm(a) !== norm(b)) { console.log('DIFF', JSON.stringify(tiles)); process.exit(1); }
  cases++; corridors += a.corridors.length;
}
console.log(`${cases} grilles identiques, ${corridors} couloirs comparés`);
