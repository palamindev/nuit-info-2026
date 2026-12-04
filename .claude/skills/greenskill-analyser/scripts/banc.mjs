#!/usr/bin/env node
// Banc de mesure du skill greenskill-analyser.
//
//   node banc.mjs scenario.mjs [--runs 15] [--warmup 3] [--json]
//   node banc.mjs --cmd "commande à mesurer" [--runs 10] [--warmup 1] [--json]
//
// Mode scénario : le module exporte setup() (optionnel, non mesuré) et run(contexte) (mesuré).
// Chaque série mesure le temps écoulé, le CPU du processus et la variation du tas après un GC.
// L’empreinte du résultat de run() permet de vérifier que la sortie est identique avant et après.
// Mode commande : temps écoulé de la commande complète, lancée dans un shell.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpus, platform, release } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};
const runs = Number(option('runs', args.includes('--cmd') ? 10 : 15));
const warmup = Number(option('warmup', args.includes('--cmd') ? 1 : 3));
const command = option('cmd', null);
const asJson = args.includes('--json');

// Le GC explicite rend la mesure du tas comparable d’une série à l’autre.
if (!command && typeof globalThis.gc !== 'function' && !process.env.BANC_CHILD) {
  const child = spawnSync(process.execPath, ['--expose-gc', ...process.execArgv, process.argv[1], ...args],
    { stdio: 'inherit', env: { ...process.env, BANC_CHILD: '1' } });
  process.exit(child.status ?? 1);
}

const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  return sorted[low] + (sorted[Math.ceil(position)] - sorted[low]) * (position - low);
};
const summary = values => ({
  median: quantile(values, 0.5), iqr: quantile(values, 0.75) - quantile(values, 0.25),
  min: Math.min(...values), max: Math.max(...values)
});
const fingerprint = value => createHash('sha256')
  .update(typeof value === 'string' ? value : JSON.stringify(value) ?? 'undefined').digest('hex').slice(0, 16);

const environment = {
  node: process.version, platform: `${platform()} ${release()}`, cpu: cpus()[0]?.model.trim(), runs, warmup
};
const metrics = { wallMs: [], cpuMs: [], heapDeltaKiB: [] };
let print;

if (command) {
  for (let i = 0; i < warmup + runs; i++) {
    const start = performance.now();
    const result = spawnSync(command, { shell: true, stdio: 'ignore' });
    const wall = performance.now() - start;
    if (result.status !== 0) throw new Error(`La commande a échoué (code ${result.status}).`);
    if (i >= warmup) metrics.wallMs.push(wall);
  }
  delete metrics.cpuMs;
  delete metrics.heapDeltaKiB;
  print = { target: command };
} else {
  const file = args.find(arg => !arg.startsWith('--') && !['runs', 'warmup'].some(name => args[args.indexOf(arg) - 1] === `--${name}`));
  if (!file) throw new Error('Indiquer un module de scénario ou --cmd "commande".');
  const scenario = await import(pathToFileURL(resolve(file)).href);
  const context = (await scenario.setup?.()) ?? {};
  let output;
  for (let i = 0; i < warmup + runs; i++) {
    globalThis.gc();
    const heapBefore = process.memoryUsage().heapUsed;
    const cpuBefore = process.cpuUsage();
    const start = performance.now();
    output = await scenario.run(context);
    const wall = performance.now() - start;
    const cpu = process.cpuUsage(cpuBefore);
    const heapAfter = process.memoryUsage().heapUsed;
    if (i < warmup) continue;
    metrics.wallMs.push(wall);
    metrics.cpuMs.push((cpu.user + cpu.system) / 1000);
    metrics.heapDeltaKiB.push((heapAfter - heapBefore) / 1024);
  }
  await scenario.teardown?.(context);
  print = { target: file, outputFingerprint: fingerprint(output) };
}

const report = { ...print, environment, ...Object.fromEntries(Object.entries(metrics).map(([k, v]) => [k, summary(v)])) };
if (asJson) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Cible : ${report.target}`);
  console.log(`Environnement : Node ${environment.node}, ${environment.platform}, ${environment.cpu}`);
  console.log(`Séries : ${runs} mesurées après ${warmup} d’échauffement`);
  if (report.outputFingerprint) console.log(`Empreinte de la sortie : ${report.outputFingerprint}`);
  for (const name of Object.keys(metrics)) {
    const { median, iqr, min, max } = report[name];
    console.log(`${name.padEnd(13)} médiane ${median.toFixed(3)}  IQR ${iqr.toFixed(3)}  min ${min.toFixed(3)}  max ${max.toFixed(3)}`);
  }
}
