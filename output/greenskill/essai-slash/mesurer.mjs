// Lance le banc du skill en alternant avant / après, 3 séries de 15 mesures par configuration.
//   node mesurer.mjs   (depuis n’importe quel dossier)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';

const banc = fileURLToPath(new URL('file:///C:/Users/yanng/Documents/Code/NuitInfo/.claude/skills/greenskill-analyser/scripts/banc.mjs'));
const here = p => fileURLToPath(new URL(p, import.meta.url));
const resultats = [];

for (const scenario of ['economie-view.mjs', 'sondage.mjs']) {
  for (const salles of [1, 3]) {
    for (let serie = 1; serie <= 3; serie++) {
      for (const variante of [false, true]) {
        const args = [banc, here(scenario), '--runs', '15', '--json', `--salles=${salles}`, ...(variante ? ['--variante'] : [])];
        const out = spawnSync(process.execPath, args, { encoding: 'utf8' });
        if (out.status !== 0) throw new Error(out.stderr);
        const r = JSON.parse(out.stdout);
        resultats.push({ scenario, salles, serie, version: variante ? 'après' : 'avant',
          empreinte: r.outputFingerprint, wallMs: r.wallMs.median, wallIqr: r.wallMs.iqr, cpuMs: r.cpuMs.median,
          heapKiB: r.heapDeltaKiB.median, environment: r.environment });
        const x = resultats.at(-1);
        console.log(`${scenario} salles=${salles} série ${serie} ${x.version.padEnd(5)} ` +
          `wall ${x.wallMs.toFixed(2)} ms (IQR ${x.wallIqr.toFixed(2)})  cpu ${x.cpuMs.toFixed(1)} ms  tas ${x.heapKiB.toFixed(0)} KiB  empreinte ${x.empreinte}`);
      }
    }
  }
}
writeFileSync(here('resultats.json'), JSON.stringify(resultats, null, 2));
