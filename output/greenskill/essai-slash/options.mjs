// Options des scénarios, lues sur la ligne de commande (le banc ignore les drapeaux inconnus) :
//   --variante   mesure la copie modifiée (game-variante.mjs, economy-variante.mjs)
//   --salles=N   taille du musée : 1 (partie en cours, 10 œuvres) ou 3 (fin de partie, 30 œuvres)
export const variante = process.env.VARIANTE === '1' || process.argv.includes('--variante');
export const salles = Number(process.argv.find(a => a.startsWith('--salles='))?.slice(9) ?? process.env.SALLES ?? 3);
