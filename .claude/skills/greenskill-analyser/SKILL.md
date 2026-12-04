---
name: greenskill-analyser
description: Repère, mesure et corrige les structures de code qui surconsomment CPU, mémoire, entrées-sorties ou réseau (boucles quadratiques, concaténations en boucle, calculs répétés, requêtes ou lectures de fichiers en boucle, sondages trop fréquents, données chargées en entier). À utiliser quand on demande de « réduire la consommation » d’un code, de le rendre plus sobre, plus économe, plus rapide ou moins gourmand en mémoire, d’analyser son impact écologique ou ses performances, ou avec /greenskill-analyser suivi d’un fichier, d’une fonction ou d’un projet.
argument-hint: "[fichier, dossier, fonction ou scénario à analyser]"
---

# GreenSkill : analyser et réduire la consommation d’un code

Objectif : réduire une consommation **mesurée** (CPU, mémoire, disque, réseau) sans changer le comportement observable. Une correction sans mesure avant et après n’est pas livrée : elle est présentée comme une piste.

Cible demandée : `$ARGUMENTS` (si vide, partir du code cité dans la demande ou du chemin le plus sollicité du projet).

## 1. Cadrer

1. Identifier la cible et son **scénario d’usage réel** : qui appelle ce code, combien de fois, avec quelle taille de données. Un code exécuté une fois au démarrage pèse moins qu’une route appelée toutes les cinq secondes par chaque client.
2. Repérer la vérification fonctionnelle existante (tests, commande de démonstration). S’il n’y en a pas, écrire d’abord un test qui fige la sortie actuelle sur des entrées représentatives.
3. Noter l’environnement : système, version du runtime, révision (`git rev-parse HEAD`), machine sur secteur ou batterie.

## 2. Repérer les structures coûteuses

Lire le chemin chaud de bout en bout avant de chercher des motifs. Les recherches ci-dessous donnent des candidats, pas des verdicts.

| Ressource | Structure à repérer | Correction habituelle |
|---|---|---|
| CPU | Recherche linéaire dans une boucle (`includes`, `indexOf`, `find`, `filter` dans un `for`/`map`), boucles imbriquées sur les mêmes données | Index `Set`/`Map` construit une fois |
| CPU | Même calcul pur refait plusieurs fois par requête ou par image (fonction appelée deux fois avec les mêmes arguments, recalcul d’un dérivé déjà connu) | Calculer une fois et transmettre le résultat ; mémoïser seulement si l’entrée est stable |
| CPU / mémoire | Concaténation de chaînes ou de tableaux en boucle (`s += …` en C#/Java, `arr = [...arr, x]`, `concat` répété, `reduce` qui recopie l’accumulateur) | `StringBuilder`, `join`, `push` |
| CPU | Expression régulière, `JSON.parse`/`stringify`, formatage de date ou `Intl` recréés à chaque appel | Compiler ou instancier une fois hors de la boucle |
| CPU | Tri complet pour obtenir un minimum ou les k premiers, `sort` dans une boucle | Parcours unique, tas, ou tri hors boucle |
| Mémoire | Chargement intégral d’un fichier ou d’une table pour en lire une partie, copies successives (`slice`, spread, `map` enchaînés) | Flux, itération paresseuse, filtrage côté source |
| Mémoire | Caches sans limite, écouteurs ou minuteries jamais retirés | Limite et expiration, `removeEventListener`, `clearInterval` |
| E/S disque | Lecture ou écriture de fichier dans une boucle, synchrone dans un serveur, écriture même si rien n’a changé | Lire une fois, regrouper, comparer avant d’écrire |
| E/S base | Requête N+1, requête non préparée dans une boucle, transaction par ligne, `SELECT *` | Jointure ou `IN`, requête préparée, transaction groupée, colonnes utiles |
| Réseau | Appel de service dans une boucle, sondage à intervalle fixe même onglet caché, réponse complète renvoyée pour un seul champ, absence de cache HTTP ou de compression sur des fichiers statiques | Appel groupé, `document.hidden`/`visibilitychange`, fragment minimal, `ETag`/`Cache-Control`, compression |
| Rendu web | Lecture de mise en page entre deux écritures du DOM, `innerHTML` complet pour un petit changement, animation en `setInterval` | Regrouper lectures puis écritures, mise à jour ciblée, `requestAnimationFrame` |

Recherches utiles (adapter au langage) :

```
rg -n "for .*\{[^}]*\.(includes|indexOf|find|filter)\(" --type js
rg -n "\+= *['\"\`]|\.concat\(|\[\.\.\.[a-zA-Z]+, " --type js
rg -n "readFileSync|writeFileSync|\.prepare\(|fetch\(|setInterval\(" --type js
rg -n "new RegExp\(|JSON\.(parse|stringify)\(" --type js
```

Pour chaque candidat, estimer `coût unitaire × fréquence × taille des données`. Ne garder que ceux qui sont sur un chemin fréquent ou qui croissent avec les données. Écarter et signaler les autres en une ligne.

## 3. Mesurer le point de départ

Mesurer avant de modifier, dans les conditions du scénario.

- **Code JavaScript en processus** : utiliser le banc fourni, qui fait un échauffement puis répète la mesure et donne la médiane et l’écart interquartile du temps, du CPU et de la mémoire allouée :

  ```
  node .claude/skills/greenskill-analyser/scripts/banc.mjs chemin/scenario.mjs --runs 15
  ```

  Le scénario est un module qui exporte `setup()` (optionnel, non mesuré) et `run(contexte)` (mesuré). Exemple dans `scripts/exemple-scenario.mjs`.
- **Commande complète** (outil CLI, script, build) : `node .claude/skills/greenskill-analyser/scripts/banc.mjs --cmd "node outil.js entree.txt" --runs 10`.
- **Autres langages** : `hyperfine` si disponible, sinon répéter la commande et relever la médiane ; mémoire avec `/usr/bin/time -v` (Linux) ou le profileur du runtime.
- **Réseau et E/S** : compter les requêtes, octets transférés ou écritures pour un scénario de durée fixe (par exemple 10 minutes de jeu), ce qui donne une économie lisible.

Règles : même machine, même révision des données, même nombre d’itérations, autres programmes lourds fermés. Répéter au moins trois séries ; une différence inférieure à l’écart interquartile n’est pas un gain.

## 4. Corriger la cause

- Corriger la structure responsable, pas ses symptômes : un index au lieu d’une recherche répétée, un calcul fait une fois au lieu de deux, un appel groupé au lieu d’une boucle d’appels.
- Garder la correction minimale et lisible, dans le style du projet. Ne pas ajouter de dépendance pour un gain mineur.
- Ne pas échanger un coût contre un autre sans le dire (un cache réduit le CPU mais augmente la mémoire).
- Préserver l’ordre des résultats, les arrondis, les erreurs levées et les cas limites (liste vide, doublons).

## 5. Vérifier

1. Relancer la vérification fonctionnelle complète (tests du projet et test d’équivalence ajouté).
2. Refaire la mesure avec la même commande et le même nombre de répétitions.
3. Si le gain n’est pas mesurable ou si un test échoue, annuler la correction et le signaler.

## 6. Rendre compte

Produire un rapport court, en reprenant ce gabarit :

```
## <projet> — <fonction ou chemin>
- Révision : <dépôt>@<commit>, environnement : <OS, runtime, machine>
- Scénario : <entrées, fréquence, durée>
- Cause : <structure coûteuse et pourquoi elle coûte>
- Correction : <résumé, fichier:ligne>
- Mesure : <commande exacte>
  | Métrique | Avant (médiane ± IQR) | Après | Gain |
- Vérification : <tests passés>
- Coût de l’analyse : <tokens d’entrée/sortie ou coût affiché par Claude>
- Bilan : gain par exécution × fréquence estimée, comparé au coût de l’analyse
```

Pour les tokens : Claude ne voit pas le compteur de sa propre session. Indiquer à l’utilisateur comment le relever : `/cost` en session interactive, ou lancer l’analyse avec `claude -p "/greenskill-analyser …" --output-format json`, qui renvoie `usage` et `total_cost_usd`. Laisser la ligne « Coût de l’analyse » à compléter plutôt que d’inventer un chiffre.

Le bilan compare deux ordres de grandeur, sans les confondre : le coût ponctuel de l’analyse (tokens) et le gain récurrent du code (CPU, mémoire, requêtes), multiplié par le nombre d’exécutions attendues.
