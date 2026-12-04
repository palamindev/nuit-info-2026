# Plan de développement de Roberto

Roberto revient de 2046 et veut redonner espoir en exposant les inventions qu’il y a découvertes. Dans ce jeu de gestion en pixel art, le joueur ouvre des coffres, compose ses expositions sur une grille et réinvestit leurs revenus pour agrandir le musée. Le [document de conception](docs/conception-jeu.md) décrit le récit et les règles retenues.

Lire le [sujet national](docs/Sujet.md), les [spécifications](specs.md), l’[architecture](architecture.md) et les [consignes agents](AGENTS.md). Les décisions créatives appartiennent à l’équipe et sont consignées dans [TASKS.md](TASKS.md). Passer à un chantier disponible lorsqu’une décision manque. Une décision humaine remplace toute proposition antérieure et peut rouvrir une étape.

## S1 Socle technique

**Dépendances.** Aucune décision créative. La mise en ligne de test nécessite un accès à un hébergement Express avec HTTPS et disque persistant.

- [ ] Initialiser Node.js et Express avec un fichier de verrouillage des dépendances, `npm start` et `npm test` via `node --test`.
- [ ] Charger un catalogue commun et préparer les routes de lecture. Construire les rendus HTML et terminal et vérifier la négociation HTTP dès la racine.
- [ ] Brancher SQLite et préparer l’état d’une partie de musée. Avec des données de test isolées, démontrer qu’un formulaire et une requête curl modifient le même état, visible depuis les deux clients. Vérifier la persistance après redémarrage.
- [ ] Mettre en ligne une instance de test et vérifier l’accès HTTPS depuis un navigateur et depuis un réseau extérieur avec curl.

**Terminé quand** les tests passent et que la même racine publique sert les deux formats attendus. Les fiches de démonstration restent des fixtures de test.

## S2 Jeu du musée et curl

**Dépendances.** S1 pour l’intégration, [H1](TASKS.md#h1-concept-et-parcours) et [H2](TASKS.md#h2-fiches-du-musée) pour le parcours public, [H6](TASKS.md#h6-mécanique-casino) pour les règles des coffres, [H8](TASKS.md#h8-grille-et-progression) pour les règles de gestion et [H3](TASKS.md#h3-action-partagée) pour l’action de démonstration curl. La grille, les services et les deux rendus peuvent avancer avec des fixtures.

- [x] Proposer un pack de sprites pixel art dans `public/sprites/`, généré par `node tools/sprites/generer-sprites.js`. Il comprend les sols, les murs, la porte, la case verrouillée, trois raretés de coffres, le socle, deux icônes et les 39 œuvres marquées #1. L’équipe a validé le style le 3 décembre 2026. Les emprises et les raretés restent provisoires. [Notice et aperçus](docs/sprites/README.md)
- [ ] Mettre en scène les souvenirs de Roberto à l’accueil et afficher la grille initiale de 5 × 5, l’entrée, les salles, les couloirs, les cases verrouillées et l’inventaire. Relier une œuvre exposée à sa fiche et donner accès au catalogue et à la chronologie. Vérifier le passage de l’accueil à une fiche sur mobile et au clavier.
- [ ] Implémenter l’obtention et l’ouverture des coffres pour débloquer les œuvres selon les règles confirmées.
- [ ] Implémenter le placement des œuvres sur une ou plusieurs cases, le contrôle d’accès depuis l’entrée et l’achat de cases derrière le seuil. Rejouer le parcours depuis le premier coffre jusqu’au premier agrandissement.
- [ ] Charger et valider [l’équilibrage](config/equilibrage.json), verser automatiquement les revenus et intégrer l’inspection de Pingu avec ses cinq critères et sa note décimale. Comparer les coûts d’un intervalle de cinq secondes et d’une seconde sur la même carte.
- [ ] Consigner le contrat de l’action approuvée dans [specs.md](specs.md#curl-moi-ça), puis relier le formulaire, la commande curl et la lecture du résultat.
- [ ] Vérifier la commande officielle à la racine sur le déploiement public avant d’ajouter la mise en page terminal. Ajouter une présentation fixe soignée, avec des titres, séparateurs ou tableaux lisibles sur 80 colonnes.
- [ ] Préparer les trois commandes à soumettre. Faire jouer, dans l’ordre, la découverte d’un écran, l’action et la lecture de son effet. L’accueil liste aussi les autres écrans.

**Terminé quand** le parcours de gestion est jouable, le contenu est consultable sur les trois écrans supplémentaires, l’action fonctionne dans les deux sens et toutes les commandes publiques respectent la limite de 10 secondes. [Défi Curl moi ça](docs/defis/defi-curl.md)

**Vérification de la conception du 3 décembre 2026.** Les 83 liens locaux des documents mis à jour ont été vérifiés. Avec Node.js v26.14.0, le JSON se charge et les exemples donnent 12 unités par versement et 3,57 étoiles. La grille, les versements en partie et le parcours navigateur restent à vérifier pendant S2.

## S3 Défis intégrés au musée

**Dépendances.** S1 et le support du parcours validé en H1. Chaque chantier démarre dès que sa propre décision est validée.

| Chantier | Dépendance créative | Résultat et vérification |
|---|---|---|
| Pingu | [H4](TASKS.md#h4-jeu-pingu) | Mini-jeu jouable sur l’accueil déployé. Rejouer une partie avec la mascotte de KPS et vérifier le rôle des éléments HTML dans les règles. |
| Bug dans la matrice | [H5](TASKS.md#h5-enquête) | Anomalies et indices intégrés à la visite. Faire suivre les indices à une personne qui découvre le musée et préparer le PDF destiné au jury. |
| All in, roue de la fortune | [H6](TASKS.md#h6-mécanique-casino) et état du musée en S2 | Tour payant en monnaie du jeu et déclenchement d’un événement aléatoire. Tester le prix, les événements retenus et leurs effets sur la partie avant de démarrer la composante IA. |
| All in, IA locale | Mécanique validée et jouable, puis [H7](TASKS.md#h7-adaptation-all-in) | Ajouter l’adaptation sans clé ni service externe. Vérifier et documenter deux choix visiteurs qui produisent des résultats pertinents et différents. |

**Terminé quand** les quatre chantiers satisfont leurs [critères dans specs.md](specs.md) et sont vérifiés sur l’instance publique.

## S4 GreenSkill

**Dépendances.** Du code représentatif du musée et une session Claude pour exécuter le skill. S4 peut avancer pendant S2 et S3.

- [x] Créer `.claude/skills/greenskill-analyser/SKILL.md`. Décrire comment repérer un coût CPU, mémoire ou entrées-sorties, mesurer le point de départ, corriger la cause et vérifier le comportement. Le skill fournit un banc de mesure (`scripts/banc.mjs` : médiane, écart interquartile, CPU, tas et empreinte de la sortie).
- [x] Vérifier le déclenchement dans Claude avec `/greenskill-analyser` et une demande d’optimisation formulée en langage naturel. Essayer le skill sur le code du musée.
- [x] Démontrer au moins une correction réelle sur un projet open source. Figer la révision, répéter la mesure avant et après dans les mêmes conditions et relever les tokens consommés.

**Vérification du 4 décembre 2026.** Claude Code 2.1.332, modèle `claude-opus-5-5`, Node.js 26.14.0. Le [rapport](docs/greenskill/rapport.md) détaille les mesures et les commandes de reproduction ; les journaux des sessions Claude sont dans `output/greenskill/`. En mode non interactif (`claude -p`), la commande `/greenskill-analyser` et la demande « Réduis la consommation de la fonction exhibitions… » ont chacune déclenché le skill, la seconde par un appel `Skill` sans que le skill soit nommé. Sur le musée, `findCorridors` (`src/grid.js`) ne crée plus d’objet à chaque test de voisinage : 200 interrogations de `/musee/etat` passent de 46,4 à 35,9 ms (−23 %, trois séries), avec une sortie identique sur 2 000 grilles et 1 232 couloirs. Les 40 tests passent et un couloir a été vérifié dans le navigateur intégré. L’essai `/greenskill-analyser` a mesuré une piste non appliquée sur le double appel à `economy.evaluate()` (−41 à −46 % sur la partie économique de `view()`, 1,64 $). Sur [slugify](https://github.com/simov/slugify) à la révision `8d8c538`, le skill a supprimé l’expression régulière appliquée à chaque caractère : −32 % dans sa mesure et −27 % dans une contre-mesure indépendante, sur 15 000 appels. La sortie est identique et les 45 tests mocha passent. L’analyse et la correction ont coûté 0,99 $ (17 497 tokens de sortie). Le 4 décembre 2026, l’équipe a décidé de laisser la piste `evaluate` à l’état de piste, sans l’appliquer au musée. Il reste à décider si l’équipe propose la correction de slugify en amont.

**Terminé quand** le skill et le rapport permettent de reproduire la démonstration et d’examiner ensemble le coût en tokens et le gain mesuré. [Défi GreenSkill](docs/defis/defi-greenskill.md)

## S5 Vérification publique et remise

**Dépendances.** S2 à S4 pour une remise complète. Préparer les dossiers au fil du développement. En cas de retard, signaler à l’équipe les critères encore ouverts et préparer les remises qui peuvent être vérifiées.

- [ ] Figer la version candidate et renseigner le README de l’application avec les prérequis, le démarrage, les tests et l’URL. Rejouer les parcours web et curl sur cette version, notamment la commande officielle depuis un autre réseau.
- [ ] Rassembler les pièces selon le [tableau des remises](specs.md#remises). Relever la version testée, les preuves et les écarts éventuels.
- [ ] Faire valider les pièces par l’équipe. L’équipe dépose les rendus et envoie les courriels avant l’échéance applicable. La Nuit se termine le vendredi 4 décembre 2026 à 08h01, heure de Paris. [Horaires officiels](https://www.nuitdelinfo.com/)
- [ ] Garder l’URL du musée accessible jusqu’au vendredi 11 décembre 2026 pour le jury curl. Confier le suivi de l’hébergement à un membre de l’équipe.
