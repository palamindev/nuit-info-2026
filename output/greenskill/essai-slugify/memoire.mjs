// Complément mémoire : node --expose-gc memoire.mjs [avant]
// - retenu : tas après GC en gardant la sortie, moins tas avant (mémoire réellement conservée)
// - GC : nombre et durée des collectes pendant 15 exécutions (pression d’allocation)
import { PerformanceObserver } from 'node:perf_hooks';
import { setup, run } from './titres.mjs';

const ctx = setup();
for (let i = 0; i < 3; i++) run(ctx);

let gcCount = 0, gcMs = 0;
const obs = new PerformanceObserver(list => {
  for (const e of list.getEntries()) { gcCount++; gcMs += e.duration; }
});
obs.observe({ entryTypes: ['gc'] });

const retenus = [];
for (let i = 0; i < 15; i++) {
  globalThis.gc();
  const avant = process.memoryUsage().heapUsed;
  globalThis.garde = run(ctx);
  globalThis.gc();
  retenus.push((process.memoryUsage().heapUsed - avant) / 1024);
  globalThis.garde = null;
}
await new Promise(r => setTimeout(r, 50));
obs.disconnect();
retenus.sort((a, b) => a - b);
// les 30 gc() explicites sont comptés aussi : on les retire
console.log(`retenu médiane ${retenus[7].toFixed(1)} KiB, GC implicites ${gcCount - 30}, durée GC totale ${gcMs.toFixed(1)} ms`);
