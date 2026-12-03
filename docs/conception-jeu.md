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

Les œuvres et le casino sont les deux sources de monnaie. Les revenus des œuvres sont ajoutés directement au solde. Les valeurs de départ utilisent un versement toutes les cinq secondes. L’intervalle peut passer à une seconde après mesure. Les [paramètres d’équilibrage](../config/equilibrage.json) fixent les seuils, les modificateurs et leurs règles de cumul.

| Règle | Effet attendu |
|---|---|
| Cohérence d’une salle | Des œuvres d’une même période exposées dans la même salle rapportent davantage. |
| Encombrement | Une salle qui contient trop d’œuvres subit un malus. Répartir les œuvres entre plusieurs salles peut l’éviter. |
| Suite d’inventions | Une suite d’inventions représentée dans le musée déclenche un bonus. |
| Collection complète | Débloquer toutes les œuvres d’une époque déclenche un bonus. |
| Étoiles du musée | Une note en étoiles reflète la qualité du musée et augmente globalement les gains. |

Les valeurs initiales et la façon de calculer les gains sont détaillées dans les [spécifications](../specs.md#équilibrage-initial). [H2](../TASKS.md#h2-fiches-du-musée) définit les œuvres, les périodes et les suites d’inventions.

## Coffres et roue de la fortune

Les coffres sont au cœur de la progression. La machine fournit des inventions et des créations en échange de monnaie du jeu, et le joueur débloque les œuvres en ouvrant les coffres. Les coffres peuvent avoir différentes raretés. Le parcours d’obtention, notamment celui du premier coffre, et le contenu de chaque rareté restent à préciser en [H6](../TASKS.md#h6-mécanique-casino).

Le joueur paie en monnaie du jeu pour lancer la roue de la fortune. À chaque tour, la roue tire un événement au hasard. Les événements du brainstorming ci-dessous peuvent toucher le solde, les revenus, les collections ou le coût d’agrandissement. [H6](../TASKS.md#h6-mécanique-casino) fixe le prix du tour, les événements de la première version et leurs probabilités.

| Événement proposé | Conséquence envisagée |
|---|---|
| Perte d’une œuvre | Retirer une œuvre de la collection du joueur. |
| Variation du prix d’une zone | Augmenter ou réduire le prix d’une zone de cases encore verrouillées qui touche des cases déjà débloquées par le joueur. |
| Œuvre d’un ensemble | Donner accès à une œuvre d’un ensemble disponible. S’il n’y en a pas, tirer une œuvre au hasard. |
| Tour gratuit | Offrir un tour de roue sans dépenser de monnaie du jeu. |
| Coffre gratuit | Accorder un coffre dont la rareté est tirée avec des probabilités propres à chaque rareté. |
| Solde ×2 | Doubler immédiatement le solde, avec une occurrence très rare. |
| Revenus ×2 | Doubler temporairement les gains pendant trois minutes. |
| Revenus ×0,5 | Diviser temporairement les gains par deux pendant trois minutes. |
| Œuvre au choix | Laisser le joueur choisir une œuvre d’une période donnée. |
| Solde ×0,5 | Diviser immédiatement le solde par deux, avec une occurrence assez fréquente. |
| Solde remis à zéro | Ramener le solde à zéro, avec une occurrence peu fréquente. |

Les indications de fréquence orientent l’équilibrage. L’équipe doit encore préciser comment les événements qui donnent accès à une œuvre passent par les coffres, comment le joueur obtient son premier coffre et ce qu’il peut faire après une perte ou une remise à zéro. L’adaptation par IA du [défi All in](defis/defi-all_in.md) fait l’objet de [H7](../TASKS.md#h7-adaptation-all-in).

## Inspection de Pingu

Un événement annonce l’arrivée de Pingu, le contrôleur du musée. Quelques bulles de dialogue introduisent l’inspection. Pingu commente ensuite chaque critère, montre la note correspondante et termine par le score total. Le résultat peut être fractionnaire, par exemple 3,57 étoiles. La note augmente les revenus du musée.

L’inspection repose sur cinq critères.

- Diversité des œuvres.
- Nombre de multiplicateurs actifs.
- Nombre d’œuvres exposées.
- Nombre de sets d’œuvres complétés.
- Progression totale du musée.

## Mini-jeu de Pingu et enquête

Pingu, la mascotte de KPS, pourrait aussi lancer le mini-jeu. Ce mini-jeu doit se dérouler sur la page principale et faire jouer le pingouin avec des éléments HTML de cette page. Ses règles seront décidées dans [H4](../TASKS.md#h4-jeu-pingu). [Consignes du défi Pingu](defis/defi-pingouin.md)

Les anomalies, leurs indices et leur résolution seront définis dans [H5](../TASKS.md#h5-enquête). [Consignes du défi Bug dans la matrice](defis/defi-bug_matrice.md)
