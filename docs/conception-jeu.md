# Conception de Roberto

## Histoire et accueil

L’accueil présente un musée en pixel art à l’ambiance calme. Roberto se remémore son voyage en 2046 avant que le joueur ne prenne en main le musée.

> De retour en 2026, Roberto repense au monde de 2046. Les gens y vivent bien mieux. Il aimerait refaire les inventions qu’il a découvertes pour redonner espoir aux gens, mais il ne se souvient plus de la manière de les fabriquer. Heureusement, il a rapporté une machine qui lui fournit des inventions et des créations en échange d’argent. Il décide de les exposer dans le musée qu’il a récupéré auprès d’un individu douteux. Il espère que ces œuvres aideront les visiteurs à imaginer et à construire un avenir meilleur.

Le [sujet national](Sujet.md) donne le cadre des fiches du musée. Elles racontent des inventions, des découvertes et d’autres réussites de l’humanité entre 2006 et 2046 en distinguant les faits historiques des projections fictives. Le catalogue est défini en [H2](../TASKS.md#h2-fiches-du-musée).

## Construire et agrandir le musée

1. Ouvrir des coffres pour débloquer des œuvres, puis les placer dans les salles disponibles sur une carte 2D en grille.
2. Organiser les expositions pour gagner de la monnaie du jeu et profiter des bonus de collection.
3. Dépenser cette monnaie pour débloquer de nouvelles cases de salles. Répartir les œuvres entre plusieurs salles à mesure que le musée grandit.

Le musée commence par une zone de 5 × 5 cases et une porte d’entrée. Toutes les cases situées derrière cette porte peuvent être achetées avec la monnaie du jeu. L’agrandissement se poursuit sans limite de taille fixée à l’avance.

Un couloir a deux cases adjacentes de large et peut avoir une longueur variable. On identifie les couloirs qui relient les zones de la grille, puis on déduit les salles des cases restantes. Plusieurs couloirs peuvent relier les mêmes salles.

Une œuvre peut occuper une ou plusieurs cases d’une salle. Après chaque placement, toutes les œuvres exposées doivent pouvoir être atteintes depuis la porte d’entrée. Seules les œuvres accessibles comptent pour les gains et les bonus liés à l’exposition.

## Revenus et collections

Les œuvres génèrent des revenus. Le casino et la détection d’anomalies peuvent aussi rapporter de la monnaie. Les revenus des œuvres sont ajoutés directement au solde. Les valeurs de départ utilisent un versement toutes les cinq secondes. L’intervalle peut passer à une seconde après mesure. Les [paramètres d’équilibrage](../config/equilibrage.json) fixent les seuils, les modificateurs et leurs règles de cumul.

| Règle | Effet attendu |
|---|---|
| Cohérence d’une salle | Des œuvres d’une même période exposées dans la même salle rapportent davantage. |
| Encombrement | Une salle qui contient trop d’œuvres subit un malus. Répartir les œuvres entre plusieurs salles peut l’éviter. |
| Suite d’inventions | Une suite d’inventions représentée dans le musée déclenche un bonus. |
| Collection complète | Débloquer toutes les œuvres d’une époque déclenche un bonus. |
| Étoiles du musée | Une note en étoiles reflète la qualité du musée et augmente globalement les gains. |

Les valeurs initiales et la façon de calculer les gains sont détaillées dans les [spécifications](../specs.md#équilibrage-initial). [H2](../TASKS.md#h2-fiches-du-musée) définit les œuvres, les périodes et les suites d’inventions.

## Coffres et roue de la fortune

Les coffres débloquent des œuvres. Le premier coffre est un coffre commun attribué automatiquement au joueur. Les suivants s’achètent dans la boutique du musée, par défaut 40, 120 ou 300 pièces selon la rareté. Les coffres communs, rares et légendaires tirent par défaut une, deux ou trois œuvres du catalogue, respectivement. Chaque tirage qui donne une œuvre déjà possédée rapporte cinq pièces à la place, y compris si l’œuvre vient d’être obtenue dans le même coffre. [Décisions H6](../TASKS.md#h6-mécanique-casino)

Le joueur paie en monnaie du jeu pour lancer la roue de la fortune. Par défaut, un tour coûte 25 pièces et les poids de tirage totalisent 100. Le [JSON du casino](../config/casino.json) permet de modifier le prix, les poids, les effets paramétrables, le contenu des coffres et la compensation des doublons.

| Événement | Conséquence |
|---|---|
| Perte d’une œuvre | Retirer une œuvre de la collection du joueur. |
| Hausse ou baisse du prix d’une zone | Modifier le prix d’une zone de cases verrouillées adjacente aux cases débloquées. Les facteurs initiaux sont respectivement ×1,25 et ×0,75. |
| Œuvre d’un ensemble | Débloquer une œuvre d’un set disponible. À défaut, tirer au hasard parmi les œuvres encore à débloquer. |
| Tour gratuit | Offrir un tour de roue sans dépenser de monnaie du jeu. |
| Coffre gratuit | Tirer la rareté du coffre avec les poids initiaux 75 pour le commun, 20 pour le rare et 5 pour le légendaire. |
| Solde ×2 | Doubler immédiatement le solde. Cette issue est très rare. |
| Revenus ×2 | Doubler les revenus pendant trois minutes. |
| Revenus ×0,5 | Diviser les revenus par deux pendant trois minutes. |
| Œuvre au choix | Laisser le joueur choisir une œuvre d’une période donnée. |
| Solde ×0,5 | Diviser immédiatement le solde par deux. Cette issue est assez fréquente. |
| Solde remis à zéro | Ramener le solde à zéro. Cette issue est peu fréquente. |

Le bouton Casino ouvre la roue et le blackjack. La main de blackjack est gratuite. Deux cartes sont distribuées au joueur et au croupier, dont une carte cachée du côté du croupier. Le joueur peut tirer ou rester. Le croupier joue selon la valeur de sa main et reste dès 17. Le joueur voit les deux événements de mise avant la distribution. Chaque main terminée tire une nouvelle mise, différente de la précédente. Entre deux mains, le joueur peut aussi payer 400 pièces par défaut pour changer les deux événements. Une égalité laisse la mise sans effet. Une main commencée reprend quand le joueur rouvre la fenêtre. [Décisions H6 et H7](../TASKS.md#h6-mécanique-casino)

## Inspection de Pingu

Un événement annonce l’arrivée de Pingu, le contrôleur du musée. Quelques bulles de dialogue introduisent l’inspection. Pingu commente ensuite chaque critère, montre la note correspondante et termine par le score total. Le résultat peut être fractionnaire, par exemple 3,57 étoiles. La note est recalculée en direct et augmente aussitôt les revenus du musée. Les visites de Pingu, espacées de trois à sept minutes, l’annoncent au joueur.

L’inspection repose sur cinq critères.

- Diversité des œuvres.
- Nombre de multiplicateurs actifs.
- Nombre d’œuvres exposées.
- Nombre de sets d’œuvres complétés.
- Progression totale du musée.

## Mini-jeu de Pingu et enquête

Pingu, la mascotte de KPS, annonce au joueur sa nouvelle note après l’inspection. Le mini-jeu est reporté. Quand il sera développé, cliquer sur Pingu pendant son dialogue lancera la partie sur la page principale. [Décisions H4](../TASKS.md#h4-jeu-pingu) · [Consignes du défi Pingu](defis/defi-pingouin.md)

Deux inventions exposées peuvent changer brièvement, la recherche en stock peut répéter la même image, la note affichée peut dépasser le maximum et du texte du jeu peut s’afficher à l’envers. Cliquer sur une anomalie rapporte de la monnaie du jeu. [Décisions H5](../TASKS.md#h5-enquête) · [Consignes du défi Bug dans la matrice](defis/defi-bug_matrice.md)
