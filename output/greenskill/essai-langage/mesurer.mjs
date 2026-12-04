// Lance banc.mjs sur toutes les combinaisons, 3 séries, et écrit resultats.tsv à côté.
//   node mesurer.mjs   (depuis la racine du projet)
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const banc = 'C:/Users/yanng/Documents/Code/NuitInfo/.claude/skills/greenskill-analyser/scripts/banc.mjs';
const lines = ['serie\tcible\ttaille\tvariante\tempreinte\twall_ms\tiqr_ms\tcpu_ms\ttas_kio'];
for (let serie = 1; serie <= 3; serie++) {
  for (const cible of ['exhibitions', 'vue', 'pose']) {
    for (const taille of ['typique', 'fin']) {
      for (const variante of ['actuel', 'piste']) {
        const out = spawnSync(process.execPath, [banc, `${here}scenario.mjs`, '--runs', '15', '--json'],
          { env: { ...process.env, TAILLE: taille, VARIANTE: variante, CIBLE: cible }, encoding: 'utf8' });
        const j = JSON.parse(out.stdout);
        const line = [serie, cible, taille, variante, j.outputFingerprint, j.wallMs.median.toFixed(2),
          j.wallMs.iqr.toFixed(2), j.cpuMs.median.toFixed(1), j.heapDeltaKiB.median.toFixed(0)].join('\t');
        console.log(line);
        lines.push(line);
      }
    }
  }
}
writeFileSync(`${here}resultats.tsv`, lines.join('\n') + '\n');
