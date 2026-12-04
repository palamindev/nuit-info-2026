// Scénario paramétré pour banc.mjs :
//   TAILLE=typique|fin VARIANTE=actuel|piste CIBLE=exhibitions|vue|pose node banc.mjs scenario.mjs --runs 15
import { scenario } from './commun.mjs';

export const { setup, run } = scenario(process.env.TAILLE ?? 'typique', process.env.VARIANTE ?? 'actuel',
  process.env.CIBLE ?? 'exhibitions');
