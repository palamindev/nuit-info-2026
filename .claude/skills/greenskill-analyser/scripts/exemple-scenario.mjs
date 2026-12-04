// Exemple de scénario pour banc.mjs : comparer une recherche linéaire répétée à un index.
// node .claude/skills/greenskill-analyser/scripts/banc.mjs .claude/skills/greenskill-analyser/scripts/exemple-scenario.mjs
export function setup() {
  const ids = Array.from({ length: 5000 }, (_, i) => `id-${i}`);
  const queries = Array.from({ length: 5000 }, (_, i) => `id-${(i * 7919) % 10000}`);
  return { ids, queries };
}

export function run({ ids, queries }) {
  // Variante coûteuse : ids.includes dans la boucle (O(n × m)).
  // Variante sobre : const index = new Set(ids); puis index.has(query) (O(n + m)).
  let found = 0;
  for (const query of queries) if (ids.includes(query)) found++;
  return found;
}
