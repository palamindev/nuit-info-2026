# Décisions créatives de l’équipe

Le [document de conception](docs/conception-jeu.md) reprend le brainstorming du 3 décembre 2026. Pour chaque fiche, indiquez le responsable, le choix validé et les éléments transmis pour le développement. Une décision ultérieure de l’équipe remplace le choix précédent.

### H1 Concept et parcours

- **Validé.** Le personnage principal s’appelle *Roberto*. L’accueil du jeu a une ambiance de musée calme en pixel art et introduit l’histoire par les souvenirs de Roberto. Roberto, de retour après avoir découvert un avenir meilleur, il veut redonner espoir en refaisant des inventions dont il a oublié la fabrication. La machine qu’il a rapportée fournit des inventions et des créations contre de l’argent. Il les expose dans un musée récupéré auprès d’un individu douteux.
- **Style graphique validé le 3 décembre 2026.** L’équipe a validé le style du [pack de sprites](docs/sprites/README.md) pour la vue légèrement inclinée, les cases de 16 × 16 pixels affichées à 32 × 32 sans lissage, la palette bois, crème et gris doux, les contours nets et les ombres simples. Les emprises des œuvres restent provisoires en [H8](#h8-grille-et-progression). Les raretés par défaut sont définies en [H6](#h6-mécanique-casino).
- **Interface validée le 4 décembre 2026.** La grille est l’écran principal, dans le style d’un jeu de gestion. Les détails d’une œuvre, les coffres, la réserve et les autres menus s’ouvrent dans des fenêtres flottantes par-dessus la grille, depuis des boutons. Les étoiles, les pièces et les menus utilisent les sprites. Pingu apparaît comme un PNJ qui discute avec le joueur par-dessus la page. La plupart des actions se font à la souris.
- **Ajustements validés le 4 décembre 2026.** Les fenêtres s’ouvrent sur le côté gauche. Un clic sur une œuvre exposée propose un bouton pour la déplacer. Le catalogue et la chronologie du jeu n’affichent que les découvertes obtenues ; les autres apparaissent en silhouette noire avec « ??? ». Les pages publiques `/expositions` et `/chronologie` restent complètes pour le défi curl.
- **Réserve et bonus validés le 4 décembre 2026.** La réserve n’affiche que les œuvres, en grille de sprites. Un clic sur une œuvre passe directement en mode placement. Les onglets Toutes, En réserve et Exposées trient la grille. Une fenêtre Bonus montre le revenu et l’origine de chaque bonus : base, regroupement par période et encombrement par salle, puis note de Pingu, époques complètes et suites pour tout le musée.
- **Horloge du musée demandée le 4 décembre 2026.** Le terme « période » n’était pas compris : le jeu parle désormais de décennie (« années 2020 »), et la roue indique la décennie tirée pour l’œuvre au choix. Le revenu s’affiche en pièces par heure du musée. La barre d’état affiche la date et l’heure du musée, qui avancent en direct. Le musée ouvre à 8 h et ferme à 18 h, sans nuit : à 18 h commence directement le lendemain à 8 h. **Vitesse validée le 4 décembre 2026 :** une heure du musée dure 30 secondes réelles, donc une journée d’ouverture dure 5 minutes. Le réglage est dans la section `clock` de [l’équilibrage](config/equilibrage.json). En attente de retour : le premier jour, fixé à la date réelle du début de partie.
- **Accueil dans le jeu demandé le 4 décembre 2026.** La page d’accueil HTML disparaît : le navigateur ouvre directement la grille (`/` redirige vers `/musee`), curl garde l’accueil texte. Au centre de l’écran, un guide présente l’histoire (texte de l’accueil) puis le jeu et ses fonctionnalités, page par page avec Précédent et Suivant. Il s’ouvre à la première visite, puis par un bouton « ? » en pixel art (`icone-aide.png`). Un bouton « Recommencer la partie » efface la progression. La barre d’état n’affiche plus le décompte des salles, couloirs et cases achetées.
- **Récit et parcours.** Voir le [texte d’accueil](docs/conception-jeu.md#histoire-et-accueil). Après l’introduction, le joueur prend en main le musée puis peut consulter la fiche d’une œuvre. Le contenu des fiches relève de [H2](#h2-fiches-du-musée).
- **Débloque.** Mise en page publique du musée et intégration des défis dans le parcours en [S2](PLAN.md#s2-jeu-du-musée-et-curl) et [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · Validé

### H2 Fiches du musée

- **Validé le 4 décembre 2026.** Intégrer la [liste annotée](docs/liste-inventions_annote.md) et associer un sprite à chaque fiche. Tester d’abord les 39 fiches marquées `#1`, puis charger les 100 fiches. Le catalogue présente les fiches prioritaires en premier. La chronologie les trie par année.
- **Valeurs d’intégration.** Emprises provisoires du manifeste de sprites, périodes par décennie et aucun set ni suite d’inventions attribués. La commande de lecture de meuble pointe vers le pupitre de GPT-3, présent dans les deux lots.
- **Débloque.** Intégration du catalogue commun web et terminal en [S2](PLAN.md#s2-jeu-du-musée-et-curl).
- **Responsable / statut.** À attribuer · Catalogue validé et intégré

### H3 Action partagée

- **Validé.** Le périmètre initial se limite à lire la description d’un meuble du musée en terminal, via sa fiche du catalogue commun.
- **Débloque.** Consultation de la fiche en [S2](PLAN.md#s2-jeu-du-musée-et-curl). Les six points du palier interaction restent hors périmètre. [Règlement curl](docs/defis/defi-curl.md)
- **Responsable / statut.** À attribuer · Lecture validée

### H4 Jeu Pingu

- **Validé.** Pingu inspecte le musée selon les cinq critères de [H8](#h8-grille-et-progression) et annonce sa nouvelle note au joueur. Quand le mini-jeu sera développé, cliquer sur Pingu pendant son dialogue lancera la partie. Le 4 décembre 2026, l’équipe a demandé des visites moins fréquentes et une évaluation en direct : la note et son bonus de revenu suivent le musée en permanence, et chaque visite de Pingu l’annonce. D’ici le mini-jeu, cliquer sur Pingu ouvre seulement son dialogue.
- **Mécanique validée.** Au clic pendant son dialogue, Pingu s’énerve, sort de sa bulle en bas et casse progressivement des éléments du musée, qui apparaissent sous forme de balises HTML avec leurs classes. Cliquer sur lui arrête l’attaque. Si le joueur ne l’arrête pas à temps, Pingu bloque temporairement l’élément touché et, selon la cible, retire une invention, divise le solde par deux, reverrouille une case de salle ou impose un zoom très fort. [Étape S3.1](PLAN.md#s31-mini-jeu-de-pingu) · [Règlement Pingu](docs/defis/defi-pingouin.md)
- **À arbitrer.** Cadence des attaques, durée du blocage, retour au zoom normal, sort d’une case occupée, arrondi du solde et éventuels effets propres à l’horloge et aux autres éléments de la barre d’état.
- **Cadence demandée le 4 décembre 2026.** Pingu doit aller plus vite et ne pas s’arrêter de lui-même, sauf sur un clic du joueur ou quand il ne reste qu’une seule invention. Intégré : marche à 900 px/s, 3 secondes pour arrêter chaque coup, aucune limite de coups, et Pingu ne vole jamais la dernière invention.
- **Proposition en attente de retour (4 décembre 2026).** Valeurs intégrées provisoirement dans [config/pingu.json](config/pingu.json) : blocage de 30 secondes, zoom imposé à 192 px pendant le blocage puis retour au zoom du joueur. Le solde est divisé par deux et arrondi à l’inférieur. Seule une case de salle achetée peut être reverrouillée ; l’œuvre qui l’occupe, et toute œuvre devenue inaccessible, retourne en réserve. L’horloge et le revenu sont seulement cassés et bloqués, sans autre effet. L’invention volée quitte aussi la collection et peut revenir par un coffre.
- **Responsable / statut.** À attribuer · Inspection intégrée, mini-jeu jouable en S3.1 avec des réglages provisoires.

### H5 Enquête

- **Validé.** Quatre anomalies. Deux inventions exposées changent aléatoirement pendant quelques secondes. La recherche dans l’inventaire peut afficher la même image pour toutes les inventions. Le jeu peut afficher trop d’étoiles. Le texte du jeu peut s’afficher à l’envers.
- **Résolution.** Le joueur qui repère une anomalie et clique dessus reçoit un bonus en monnaie du jeu.
- **Réglages validés le 4 décembre 2026.** [La configuration](config/enquete.json) conserve un délai initial de 15 secondes, des créneaux espacés de 22 secondes, 12 secondes par occurrence et 10 pièces par signalement. Le titre du musée sert au texte inversé et la fenêtre Enquête fournit les indices.
- **Débloque.** Intégration de l’enquête et rédaction du dossier jury en [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · Anomalies et récompense validées

### H6 Mécanique casino

- **Validé.** Un tour payant de la roue tire un événement du [tableau des événements](docs/conception-jeu.md#coffres-et-roue-de-la-fortune), dont un coffre gratuit. Un ou plusieurs autres mini-jeux présentent chacun une mise associant un bonus à la victoire et un malus à la défaite. Le joueur peut jouer sans droit d’entrée ou revenir quand la mise a changé. Les mini-jeux partagent les mêmes événements que la roue.
- **Valeurs déléguées.** Le [JSON du casino](config/casino.json) contient les raretés, leur contenu, la conversion des doublons, le prix du tour et les poids des événements et des raretés.
- **Premier coffre validé le 4 décembre 2026, remplacé le même jour.** Il n’y a plus de coffre de départ : le joueur reçoit directement une invention tirée au hasard, une fois par partie (`initialWork` dans [la progression](config/progression.json)).
- **Ouverture des coffres demandée le 4 décembre 2026.** Le menu des coffres disparaît. Un coffre acheté en boutique ou gagné à la roue s’ouvre aussitôt, au centre de l’écran, avec une animation (le coffre tremble, s’ouvre, puis les œuvres apparaissent). Les coffres en attente d’une ancienne sauvegarde s’ouvrent à la lecture suivante.
- **Boutique validée le 4 décembre 2026.** Le joueur achète des coffres dans une boutique. Les prix par défaut, modifiables dans `chests.shop` du [JSON du casino](config/casino.json), sont de 40 pièces pour le commun, 120 pour le rare et 300 pour le légendaire.
- **Validé le 4 décembre 2026.** Le bouton Casino ouvre les choix Roue de la fortune et Blackjack. Au blackjack, le joueur tire une carte ou reste. Les deux événements de mise sont affichés à gauche sur grand écran. Un événement positif s’applique à la victoire et un négatif à la défaite. Le joueur peut relancer les deux événements contre des pièces. Un événement impossible consomme le tour de roue et l’interface l’indique.
- **Valeur déléguée.** La relance de la mise coûte 400 pièces par défaut dans `blackjack.rerollPrice` du [JSON du casino](config/casino.json) (10 avant le 4 décembre 2026).
- **Mise renouvelée demandée le 4 décembre 2026.** Pour qu’on ne puisse pas rejouer sans fin le même bonus contre le même malus, chaque main terminée (victoire, défaite ou égalité) tire une nouvelle mise, différente de la précédente des deux côtés. La relance payante passe à 400 pièces.
- **Débloque.** Coffres en [S2](PLAN.md#s2-jeu-du-musée-et-curl), roue et préparation des mini-jeux en [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · Règles de la roue et principe des mises validés

### H7 Adaptation All in

- **Validé.** Garder une IA locale simple. Elle peut, par exemple, choisir le meilleur coup à partir de l’état courant d’un mini-jeu de casino.
- **Intégration.** Le croupier de blackjack joue localement. Il tire sous 17 et reste à partir de 17, y compris si un as compte pour 11. Le choix dépend de la valeur de sa main.
- **Débloque.** Intégration et démonstration de l’IA sans clé en [S3](PLAN.md#s3-défis-intégrés-au-musée) une fois le mini-jeu choisi.
- **Responsable / statut.** À attribuer · Périmètre de l’IA validé

### H8 Grille et progression

- **Validé.** Zone initiale de 5 × 5 et agrandissement sans limite prédéfinie derrière la porte d’entrée. Les couloirs ont deux cases de large et une longueur variable. Les autres cases forment les salles. Les œuvres occupent une ou plusieurs cases d’une salle et doivent être accessibles depuis l’entrée pour compter.
- **Revenus et inspection.** Les revenus sont crédités automatiquement toutes les secondes ou toutes les cinq secondes selon les mesures. Pingu annonce l’inspection, dialogue, commente chacun des cinq critères et donne une note totale qui peut comporter des décimales. Voir l’[inspection de Pingu](docs/conception-jeu.md#inspection-de-pingu).
- **Valeurs déléguées.** L’[équilibrage initial](config/equilibrage.json) contient les seuils, modificateurs et cumuls. L’intervalle de départ est de cinq secondes. Le bonus lié à la note est défini par une seule fonction dans le code de jeu prévu.
- **Validé le 4 décembre 2026.** Le solde initial et le prix des cases sont configurables. Pingu intervient automatiquement, avec un nouveau délai aléatoire après chaque visite.
- **Valeurs d’intégration.** 20 pièces au départ, 10 pièces par case et délai tiré de 180 à 420 secondes, allongé le 4 décembre 2026, dans [la configuration de progression](config/progression.json).
- **Débloque.** Mise en œuvre des règles définitives de construction et de revenus en [S2](PLAN.md#s2-jeu-du-musée-et-curl). Les structures de données, l’affichage et les tests peuvent avancer avec des fixtures.
- **Responsable / statut.** À attribuer · Grille, revenus, progression et inspections intégrés
