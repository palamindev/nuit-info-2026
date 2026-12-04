// Vérifie que la piste rend exactement la même sortie que exhibitions sur des musées tirés au hasard
// (couloirs, salles séparées, œuvres bloquantes, identifiants inconnus, entrée occupée).
import assert from 'node:assert/strict';
import { catalogue, digest, exhibitionsPiste, key, layout, state, variants } from './commun.mjs';

let seed = 42;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const ids = [...catalogue.byId.keys(), 'inconnu'];
let cases = 0;
const check = s => {
  const map = layout(s);
  assert.deepEqual(digest(exhibitionsPiste(map, s.placements, catalogue)),
    digest(variants.actuel(map, s.placements, catalogue)));
  cases++;
};

check(state('typique'));
check(state('fin'));
check({ initialSize: 5, purchasedTiles: [], placements: [] });
check({ initialSize: 5, purchasedTiles: [], placements: [{ id: ids[0], x: 2, y: 0 }] });
for (let n = 0; n < 2000; n++) {
  const tiles = new Map();
  for (let i = 0; i < Math.floor(random() * 60); i++) {
    const cell = { x: Math.floor(random() * 12) - 3, y: Math.floor(random() * 12) };
    tiles.set(key(cell), cell);
  }
  const placements = [];
  for (let i = 0; i < Math.floor(random() * 15); i++) {
    placements.push({ id: ids[Math.floor(random() * ids.length)], x: Math.floor(random() * 10) - 2, y: Math.floor(random() * 10) });
  }
  check({ initialSize: 5, purchasedTiles: [...tiles.values()], placements });
}
console.log(`Équivalence vérifiée sur ${cases} musées.`);
