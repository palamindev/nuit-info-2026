# GreenSkill : rapport de démonstration

Ce rapport présente le skill Claude `greenskill-analyser`, livré pour le [défi GreenSkill](../defis/defi-greenskill.md). Il montre son déclenchement, un essai sur le code du musée de Roberto et une correction sur un projet open source. Pour chaque cas, il compare le coût en tokens de l’analyse au gain mesuré sur l’exécution du code.

## Le skill

- [`.claude/skills/greenskill-analyser/SKILL.md`](../../.claude/skills/greenskill-analyser/SKILL.md) décrit la démarche en six étapes : cadrer, repérer, mesurer, corriger, vérifier, rendre compte. Il fournit une table des structures coûteuses par ressource (CPU, mémoire, disque, base de données, réseau, rendu web) avec leur correction habituelle, ainsi qu’un gabarit de rapport.
- [`scripts/banc.mjs`](../../.claude/skills/greenskill-analyser/scripts/banc.mjs) mesure un scénario JavaScript en processus. Il fait des passes d’échauffement, puis donne la médiane et l’écart interquartile du temps écoulé, du CPU et de la variation du tas. Il calcule aussi une empreinte SHA-256 de la sortie, qui permet de vérifier qu’elle est identique avant et après une correction. Avec `--cmd`, il mesure une commande complète.
- Règle principale : une correction n’est livrée que si la mesure avant/après montre un gain supérieur à l’écart interquartile et si la vérification fonctionnelle passe. Sinon, elle est présentée comme une piste.

## Environnement commun

Windows 11 (10.0.26300), Node.js v26.14.0, Intel Core i9-13900HX, Claude Code 2.1.332 avec le modèle `claude-opus-5-5`. Toutes les mesures sont faites sur la même machine, avec trois séries de 15 exécutions après 3 passes d’échauffement. Les valeurs données sont la médiane des trois médianes. Sous Windows, le compteur CPU de Node avance par pas d’environ 16 ms : le temps écoulé est donc la métrique principale.

## Déclenchement dans Claude

Les deux essais ont été lancés en mode non interactif, à la racine du dépôt, avec `claude -p … --output-format stream-json --verbose`. Ce mode enregistre chaque appel d’outil et le décompte final des tokens. Les journaux sont dans [`output/greenskill/`](../../output/greenskill/).

| Mode | Demande | Preuve du déclenchement | Tours | Tokens (sortie / entrée totale, dont cache) | Coût affiché |
|---|---|---|---|---|---|
| Commande | `/greenskill-analyser src/economy.js et son appel dans view() …` | Le skill est chargé par la commande. Claude suit ses étapes (environnement, scénario, `banc.mjs`, équivalence, gabarit de rapport). | 39 | 27 565 / 1 720 527 (1 624 840 lus en cache) | 1,64 $ |
| Langage naturel | « Réduis la consommation de la fonction exhibitions dans src/grid.js … » | Le premier outil appelé est `Skill` avec `greenskill-analyser`, sans que le skill soit nommé. | 24 | 13 913 / 966 861 (898 032 lus en cache) | 1,01 $ |

Les deux demandes étaient limitées à l’analyse et à la mesure, sans modification du projet.

## Essai 1 : le code du musée

### Correction livrée : `findCorridors` dans `src/grid.js`

- **Scénario.** Chaque onglet ouvert interroge `/musee/etat` toutes les 5 s. Chaque interrogation lit la partie, recalcule le plan (`layout`) et rend le fragment d’état. Le scénario [`tools/greenskill/scenario-musee.mjs`](../../tools/greenskill/scenario-musee.mjs) construit un grand musée (25 cases achetées, 100 œuvres débloquées, 18 œuvres exposées), puis enchaîne 200 interrogations, soit environ 17 minutes de jeu pour un joueur.
- **Repérage.** Un profil CPU (`node --cpu-prof`) attribue 14 % du temps à la fonction `offset` de `findCorridors` et environ la moitié à `grid.js` au total. Pour chaque test de voisinage, `offset` créait un objet à clés calculées (`{ [axis]: …, [across]: … }`), un type d’objet lent pour V8, puis une chaîne pour la clé.
- **Correction.** Les tests de voisinage construisent directement la clé de la case. Les objets ne sont créés que pour les cases des couloirs trouvés (`src/grid.js`, fonction `findCorridors`).
- **Vérification.**
  - `npm test` : 40 tests sur 40 passent.
  - [`tools/greenskill/equivalence-grille.mjs`](../../tools/greenskill/equivalence-grille.mjs) compare l’ancienne et la nouvelle version de `layout` sur 2 000 grilles. Ces grilles contiennent 1 232 couloirs, et les sorties sont identiques.
  - L’empreinte de sortie du scénario est la même avant et après (`dd6655e316ac8162`).
  - Dans le navigateur intégré, un couloir de deux cases entre deux salles s’affiche comme avant.
- **Mesure.** Commande : `node .claude/skills/greenskill-analyser/scripts/banc.mjs tools/greenskill/scenario-musee.mjs --runs 15`.

| Métrique (200 interrogations) | Avant (3 séries) | Après (3 séries) | Gain |
|---|---|---|---|
| Temps écoulé, médiane ± IQR | 47,6 ± 3,9 / 45,6 ± 4,2 / 46,4 ± 4,6 ms | 37,3 ± 4,8 / 34,8 ± 3,8 / 35,9 ± 3,5 ms | **−23 %** (46,4 → 35,9 ms) |
| CPU, médiane | 62 / 61 / 62 ms | 47 / 47 / 46 ms | −24 % |

Le gain est d’environ 52 µs de calcul par interrogation, soit environ 0,4 s de CPU serveur par jour pour un joueur qui garde l’onglet ouvert 10 heures (7 200 interrogations).

### Pistes mesurées par le skill, non appliquées (décision de l’équipe du 4 décembre 2026)

L’essai `/greenskill-analyser` a trouvé un double appel à `economy.evaluate()` dans `view()` : `inspect()` le refait en entier pour ne changer que la note. Il a mesuré une variante sur une copie hors du projet, avec une sortie identique sur 30 parties de 60 lectures :

- −41 à −46 % sur la partie économique de `view()` ;
- −20 % sur 120 interrogations avec une salle ;
- aucun gain de temps mesurable avec trois salles, car le gain y est plus petit que l’écart interquartile, mais −69 % d’allocations.

Il signale aussi que `read()` recalcule la vue que `update()` vient de produire. Ce serait le levier le plus important, mais il n’a pas été mesuré. Les scénarios de cet essai sont dans [`output/greenskill/essai-slash/`](../../output/greenskill/essai-slash/).

L’essai en langage naturel a examiné `exhibitions`, une fonction déjà linéaire. Il a mesuré une variante qui calcule chaque clé de case une seule fois. La sortie est identique sur 2 004 musées. Le gain va de −27 à −36 % sur la fonction seule, et de −12 à −15 % sur l’affichage complet, soit environ 2 µs par affichage dans une partie typique. Le skill a conclu que ce gain ne couvrait pas le coût de l’analyse et ne recommande la correction que si `grid.js` est modifié pour une autre raison. Les scénarios sont dans [`output/greenskill/essai-langage/`](../../output/greenskill/essai-langage/). Ses mesures ont été prises après la correction de `findCorridors`.

Les trois sessions ont tenté d’écrire dans `output/` et ont été bloquées par la règle d’autorisation `Write(output/greenskill/**)`, que Claude Code n’a pas reconnue. Elles ont alors travaillé dans leur dossier temporaire, et leurs fichiers ont été copiés ensuite dans `output/greenskill/`.

## Essai 2 : projet open source slugify

- **Projet.** [simov/slugify](https://github.com/simov/slugify) 1.6.9, révision `8d8c538c53ddf5c1023c8b4769681bb53877746b` (29 juin 2026). Cette bibliothèque transforme des titres en adresses et elle est téléchargée plusieurs millions de fois par semaine sur npm.
- **Session.** `claude -p "/greenskill-analyser slugify.js — …"`, lancée dans un clone de la révision où le dossier du skill avait été copié. Les droits d’édition étaient limités à `slugify.js`. Le journal est dans [`output/greenskill/slugify-session.jsonl`](../../output/greenskill/slugify-session.jsonl).
- **Cause trouvée.** `replace()` découpait le titre caractère par caractère, puis un `reduce` concaténait chaque caractère après lui avoir appliqué une expression régulière (`.replace(/[^\w\s$*_+~.()'"!\-:@]+/g, '')`). Chaque caractère entraînait donc un objet RegExp, un appel de remplacement et deux chaînes temporaires.
- **Correction.** L’expression régulière par défaut est compilée une fois. Une boucle construit la chaîne, puis une seule passe de suppression s’applique au résultat. La règle par défaut est une classe de caractères : une passe sur toute la chaîne donne donc exactement le même résultat qu’une passe par caractère. Un motif personnalisé `options.remove` reste appliqué caractère par caractère, car un motif comme `/ab/g` se comporterait autrement. Différence : [`output/greenskill/slugify-correction.diff`](../../output/greenskill/slugify-correction.diff).
- **Vérification par la session.**
  - Les 45 tests mocha du projet passent.
  - 742 376 comparaisons ancienne/nouvelle version ne montrent aucune différence. Elles couvrent toutes les clés de la table et des locales, les paires de substitution, les accents combinants, les 34 jeux d’options et les motifs `remove` personnalisés (global, non global, sticky, chaîne).
- **Contre-vérification indépendante.**
  - Scénario : [`tools/greenskill/scenario-slugify.mjs`](../../tools/greenskill/scenario-slugify.mjs), 5 000 titres en français, allemand, russe et grec, avec symboles, appelés avec trois jeux d’options dont `locale: 'de'` et `replacement: '_'`, soit 15 000 appels.
  - La sortie est identique avant et après (empreinte `b9e437809ee2479b`) et les 45 tests mocha passent.

| Mesure | Avant (3 séries) | Après (3 séries) | Gain |
|---|---|---|---|
| Scénario de la session, 10 000 appels | 59,9 / 60,1 / 69,5 ms | 41,7 / 40,5 / 40,3 ms | **−32 %** |
| Scénario indépendant, 15 000 appels | 60,0 ± 1,9 / 60,7 ± 2,1 / 58,8 ± 0,9 ms | 43,7 ± 2,6 / 44,0 ± 1,9 / 44,0 ± 2,0 ms | **−27 %** (60,0 → 44,0 ms) |
| CPU (scénario indépendant) | 62 / 62 / 63 ms | 47 / 47 / 47 ms | −24 % |
| Ramasse-miettes pendant 15 exécutions (session) | 45 | 15 | ÷3 |

Le gain est d’environ 1,1 µs par appel. La correction n’a pas été proposée en amont : l’équipe peut décider d’ouvrir une demande de fusion sur le dépôt de slugify.

## Coût du skill et gain obtenu

| Cas | Coût ponctuel de l’analyse | Gain récurrent mesuré | Seuil de rentabilité indicatif |
|---|---|---|---|
| Musée, piste `evaluate` | 1,64 $, 27 565 tokens de sortie | −20 % de temps sur une petite partie, −69 à −81 % d’allocations | Plusieurs milliers de parties actives, selon la session elle-même |
| Musée, `findCorridors` (correction faite dans cette session de développement, hors mesure de tokens) | Non isolé | 52 µs par interrogation, 0,4 s de CPU par joueur et par jour | Dépend de l’audience du musée |
| slugify | 0,99 $, 17 497 tokens de sortie, 1 336 316 tokens d’entrée (dont 1 288 405 lus en cache), 30 tours, 3 min 23 s | 1,1 à 1,9 µs par appel, ÷3 de ramasse-miettes | Avec quelques millions de téléchargements hebdomadaires, le gain cumulé dépasse vite un coût unique |

Les deux grandeurs ne s’additionnent pas : le coût en tokens est payé une fois, sur des serveurs d’inférence, alors que le gain se répète à chaque exécution chez chaque utilisateur du code. Le skill est donc surtout rentable sur du code très exécuté : une bibliothèque largement utilisée, ou une route interrogée en continu. Sur un code peu sollicité, il le dit lui-même et classe la correction comme une piste.

## Reproduire

```
npm test
node .claude/skills/greenskill-analyser/scripts/banc.mjs tools/greenskill/scenario-musee.mjs --runs 15
git show 89e0601:src/grid.js > ancien-grid.mjs
node tools/greenskill/equivalence-grille.mjs ancien-grid.mjs

git clone https://github.com/simov/slugify.git && git -C slugify checkout 8d8c538c53ddf5c1023c8b4769681bb53877746b
git -C slugify show HEAD:slugify.js > slugify-avant.js
SLUGIFY_PATH=slugify-avant.js node .claude/skills/greenskill-analyser/scripts/banc.mjs tools/greenskill/scenario-slugify.mjs --runs 15
git -C slugify apply ../output/greenskill/slugify-correction.diff
SLUGIFY_PATH=slugify/slugify.js node .claude/skills/greenskill-analyser/scripts/banc.mjs tools/greenskill/scenario-slugify.mjs --runs 15
```

Sous PowerShell, remplacer `SLUGIFY_PATH=… node …` par `$env:SLUGIFY_PATH='…'; node …`.
