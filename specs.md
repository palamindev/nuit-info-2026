# Spécifications du musée et des défis

Les critères ci-dessous décrivent le rendu attendu. Les choix éditoriaux et les règles de jeu seront complétés à partir des décisions validées dans [TASKS.md](TASKS.md). Le [plan](PLAN.md) indique quand chaque chantier peut démarrer.

## Musée des réussites de l’humanité

Le jeu s’appelle *Roberto*. Le navigateur ouvre directement la grille du musée. À la première visite, un guide au centre de l’écran présente les souvenirs de Roberto et son projet de musée, puis le jeu page par page ; le bouton « ? » le rouvre. Le joueur peut ensuite aménager le musée, consulter les fiches et parcourir la chronologie. Le [texte d’accueil](docs/conception-jeu.md#histoire-et-accueil) reprend l’histoire validée en [H1](TASKS.md#h1-concept-et-parcours).

**Acceptation.** Depuis l’accueil, atteindre une fiche, comprendre la réussite présentée et revenir au jeu sur mobile puis au clavier. Vérifier la lisibilité des titres, l’ordre du focus et l’accès aux commandes du parcours. Les fiches s’inscrivent dans la période 2006–2046 et distinguent les événements historiques des projections fictives. [Sujet national](docs/Sujet.md)

## Gestion du musée

Les règles du jeu sont décrites dans le [document de conception](docs/conception-jeu.md). Les valeurs de départ sont dans [le fichier d’équilibrage](config/equilibrage.json).

- **Grille.** Démarrer avec une zone de 5 × 5 et une porte d’entrée. Vérifier la détection des salles sur une carte avec deux couloirs de longueurs différentes entre les mêmes salles. Chaque couloir fait deux cases de large. Acheter une case derrière la porte au-delà de la zone de départ et vérifier qu’une case devant la porte est refusée.
- **Coffres.** Obtenir et ouvrir un coffre selon les règles de [H6](TASKS.md#h6-mécanique-casino). La partie commence avec une invention offerte, sans coffre. Un coffre acheté ou gagné s’ouvre aussitôt au centre de l’écran : vérifier qu’il attribue les œuvres prévues par le tirage, qu’elles apparaissent dans l’inventaire et peuvent être placées, et que l’animation n’est jouée qu’une fois. Deux achats simultanés avec un solde pour un seul coffre n’en ouvrent qu’un. Acheter un coffre en boutique au prix du JSON et vérifier le refus avec un solde insuffisant ou une rareté inconnue. Le catalogue du jeu ne révèle que les œuvres découvertes.
- **Placement.** Placer une œuvre débloquée d’une case et une autre de plusieurs cases dans une salle. Retrouver leurs fiches. Refuser un chevauchement, une emprise dans un couloir ou une pose qui rend une œuvre inaccessible depuis l’entrée. Une pose invalide laisse l’état intact. Si une œuvre est inaccessible quand on relit la carte, l’exclure des revenus et des bonus d’exposition.
- **Revenus.** Vérifier que le solde est crédité sans action du joueur à chaque intervalle. Vérifier que les règles de cumul et les seuils suivent le JSON. Utiliser des exemples avec et sans regroupement par période, encombrement, suite d’inventions exposée, collection d’époque complète et note en étoiles. La fenêtre Bonus détaille chaque facteur par salle et pour le musée ; le produit du sous-total des salles et du multiplicateur du musée redonne le taux affiché.
- **Inspection.** Attendre une intervention de Pingu et vérifier la note et le commentaire pour chacun des cinq critères. Pingu annonce au joueur la nouvelle note, éventuellement décimale. La note est recalculée en direct à chaque lecture de la partie et son bonus s’applique aussitôt aux revenus ; vérifier qu’un placement ou un achat la modifie sans attendre Pingu. Vérifier que le rapport de visite et l’échéance suivante sont conservés. Le délai jusqu’à la prochaine visite est tiré à nouveau à chaque inspection.

La [démonstration de S2](README.md#démonstration-locale-de-s2) permet de rejouer ces actions avec le catalogue du musée et des inspections rapprochées.

### Équilibrage initial

Une œuvre accessible rapporte par défaut une unité par seconde. Chaque salle est évaluée sur ses œuvres accessibles. À partir de deux œuvres d’une même période, ces œuvres reçoivent un bonus ×1,20. Au-delà de quatre œuvres, un malus ×0,80 s’applique à la salle. Une suite d’inventions exposée dans le musée et une époque entièrement débloquée apportent respectivement ×1,15 et ×1,25 au total du musée. Par défaut, le JSON limite le bonus de période à une période par salle, en privilégiant celle qui rapporte le plus, et les bonus de suite et d’époque complète à une application chacun. Les facteurs applicables au même montant se multiplient. Avec un cumul configuré en `add`, additionner leurs écarts par rapport à 1 et appliquer le facteur obtenu, borné à zéro.

**Horloge du musée.** Le jeu affiche la date et l’heure du musée. Le premier jour est la date du début de partie, à 8 h. Par défaut, une heure du musée dure 30 secondes réelles, soit une journée d’ouverture en 5 minutes. Le musée ferme à 18 h et rouvre aussitôt le lendemain à 8 h : il n’y a pas de nuit et le revenu continue sans interruption. Le revenu et les bonus s’affichent en pièces par heure du musée, soit le taux par seconde multiplié par `clock.secondsPerGameHour` : une œuvre rapporte 30 pièces par heure. Vérifier qu’à 17 h 59 le jour reste le même, qu’à 18 h l’horloge affiche le lendemain à 8 h, et que l’heure avance dans la barre d’état sans recharger la page.

**Exemple de revenu.** Avec deux œuvres accessibles d’une même période dans une salle, aucun autre modificateur et un solde de 20, le versement après cinq secondes est `2 × 1 × 1,20 × 5 = 12`. Le solde passe à 32, puis à 22 si le joueur achète une case au prix de test de 10.

Pour l’inspection, les cinq critères valent chacun jusqu’à une étoile. Voici le calcul de départ, avec les cibles du JSON.

| Critère | Calcul de sa part d’étoile |
|---|---|
| Diversité des œuvres | Nombre de périodes représentées par des œuvres accessibles, rapporté à une cible de 3. |
| Multiplicateurs actifs | Nombre de bonus économiques actifs et issus des collections, rapporté à une cible de 4. |
| Nombre d’œuvres | Nombre d’œuvres accessibles, rapporté à une cible de 12. Une œuvre de plusieurs cases compte une fois. |
| Sets d’œuvres | Nombre de sets complétés, rapporté à une cible de 3. |
| Progression totale | Moyenne entre la part du catalogue débloquée et le nombre de cases achetées rapporté à une cible de 25. |

Chaque ratio est borné entre 0 et 1. Additionner les parts avant d’arrondir le total à deux décimales. Le bonus de revenu par défaut est de 10 % par étoile, appliqué par une fonction dédiée dans le code. Par exemple, avec deux périodes, trois bonus, onze œuvres accessibles, deux sets complétés, la moitié du catalogue acquise et seize cases achetées, le résultat est **3,57 étoiles**, soit **+35,7 %** de revenus.

## Curl moi ça

Le visiteur utilise la même racine et les mêmes données que dans le navigateur. Les routes et la négociation sont décrites dans [architecture.md](architecture.md#données-et-routes).

En S1, appliquer les vérifications de routes et de formats en local sur les fiches d’essai. En S2, rejouer localement le catalogue, la fiche et la chronologie avec les fiches intégrées. En S5, rejouer les commandes sur l’instance HTTPS depuis un autre réseau.

- **Accueil éliminatoire.** La commande `curl -sL --max-time 10 URL_PUBLIQUE` affiche le nom du musée, son propos en trois lignes et la liste des commandes disponibles. La même adresse ouverte dans un navigateur ouvre le musée, avec le guide d’introduction à la première visite. Sous Windows, utiliser `curl.exe`.
- **Parcours.** Ouvrir trois écrans supplémentaires distincts à partir de la liste des commandes. Vérifier que chacun présente un contenu réel du musée, qu’il permet de poursuivre la visite et que les réponses et erreurs terminal restent lisibles en UTF-8 sur 80 colonnes, avec ou sans couleur. Prévoir une mise en page statique soignée pour la première lecture du jury. Toutes les commandes répondent en moins de dix secondes. Les écrans publics sont accessibles sans compte et exempts de contenu choquant.
- **Description d’un meuble.** Suivre le lien d’un meuble depuis le catalogue et lire sa description avec `curl -sL --max-time 10 URL_PUBLIQUE/expositions/IDENTIFIANT`. Vérifier le même titre et la même description côté web et un code 404 avec un identifiant inconnu. La consultation se fait en lecture seule. [Décision H3](TASKS.md#h3-action-partagée)
- **Vérification publique.** Rejouer la commande officielle puis les commandes catalogue, fiche et chronologie depuis un autre réseau. Le palier interaction, qui exige une mutation visible côté web et côté terminal et vaut six points, reste hors périmètre.

[Consignes du défi Curl moi ça](docs/defis/defi-curl.md)

## All in sur l’expérience utilisateur

Le joueur accède à la roue depuis le musée. Un tour payant déclenche l’un des [événements du casino](docs/conception-jeu.md#coffres-et-roue-de-la-fortune), selon les poids du [JSON](config/casino.json). Les mini-jeux à mises utilisent les mêmes événements. Avant de jouer, le joueur voit le bonus en cas de victoire et le malus en cas de défaite. Il peut revenir après le renouvellement de la mise. Le casino utilise exclusivement la monnaie du jeu.

- **Roue et coffres.** Vérifier le débit et le refus avec un solde insuffisant. Tester chaque issue avec un tirage contrôlé, y compris le tour gratuit sans débit, les trois raretés du coffre offert, la compensation d’un doublon et l’échéance des modificateurs après trois minutes.
- **Roue.** Un tour offert est utilisé en priorité. Une zone regroupe les cases verrouillées adjacentes aux cases ouvertes et reliées entre elles par un bord. Les prix de case sont arrondis à la pièce et le dernier effet de revenu remplace le précédent. Lorsque l’effet tiré ne peut pas s’appliquer, le tour est consommé et un message l’indique.
- **Blackjack.** Le Casino donne accès aux deux jeux. Le blackjack distribue deux cartes par joueur dans un jeu de 52 cartes. Une carte du croupier est cachée jusqu’au résultat. Le joueur peut tirer ou rester. L’as vaut 1 ou 11 et un blackjack naturel l’emporte sur un 21 obtenu avec plus de deux cartes. Une égalité n’a aucun effet.
- **Mises.** Vérifier le bonus et le malus avant la distribution, à gauche de la table sur grand écran. Distribuer gratuitement, fermer la fenêtre et retrouver la main. Après la fin de la main, vérifier qu’une nouvelle mise différente est proposée, puis relancer les deux événements pour 400 pièces par défaut et vérifier le refus si le solde ne suffit pas. Vérifier qu’une victoire ou une défaite applique son effet une seule fois, même si la requête est répétée.
- **IA locale.** Vérifier que le croupier tire sous 17 et reste à partir de 17, y compris sur un 17 avec un as valant 11. [Décision H7](TASKS.md#h7-adaptation-all-in) · [Consignes du défi All in](docs/defis/defi-all_in.md)

## Bug dans la matrice

La visite contient les quatre anomalies de [H5](TASKS.md#h5-enquête). Vérifier que deux inventions exposées reprennent leur apparence après quelques secondes, qu’une recherche en stock peut répéter le même visuel, qu’une note factice dépasse le maximum réel et que du texte du jeu peut s’afficher à l’envers. Les anomalies touchent le rendu. Le catalogue, les placements, la note d’inspection et les revenus calculés restent cohérents. Vérifier le crédit de monnaie au premier clic sur une occurrence active et l’absence de crédit supplémentaire au second clic.

Les paramètres validés de [l’enquête](config/enquete.json) fixent un délai initial de 15 secondes, des créneaux espacés de 22 secondes, une durée de 12 secondes et une récompense de 10 pièces. La fenêtre Enquête donne des indices d’observation. La recherche doit afficher au moins deux résultats de visuels distincts pour rendre l’anomalie perceptible.

**Acceptation.** Une personne qui découvre le musée peut suivre les indices et expliquer les anomalies sans lire le corrigé. Les anomalies demandent de l’observation, s’intègrent à la visite et leur résolution est accessible. Le PDF pour le jury présente brièvement le musée et précise, pour chaque anomalie, sa description, son emplacement et son intention narrative. Il indique le nombre total d’anomalies. [Consignes du défi Bug dans la matrice](docs/defis/defi-bug_matrice.md)

Pour l’essai de découverte, ouvrir une partie neuve et donner uniquement la consigne « Visitez le musée et utilisez les indices du menu Enquête pour signaler ce qui vous paraît inhabituel ». Pour chaque anomalie repérée, relever l’indice suivi, l’élément signalé et l’explication de la personne avant de consulter le corrigé.

## Pingouin prend la page

Le joueur trouve Pingu de KPS sur la page principale dans son rôle de contrôleur du musée. Le mini-jeu se déclenche uniquement au clic sur Pingu pendant son dialogue. Pingu sort de sa bulle en bas de l’écran, attaque progressivement les éléments du musée et fait apparaître leur balise HTML avec leurs classes. Un clic sur Pingu pendant l’attaque l’arrête. Si l’attaque aboutit, l’accès à l’élément ciblé est bloqué temporairement. Selon la cible, le joueur perd une invention, son solde est divisé par deux, une case de salle est reverrouillée ou la vue subit un zoom très fort. [Décision H4](TASKS.md#h4-jeu-pingu)

**Acceptation du défi.** Depuis l’accueil déployé, vérifier qu’un clic hors dialogue ne déclenche pas le mini-jeu. Pendant le dialogue, cliquer sur Pingu, vérifier qu’il sort de sa bulle et que chaque élément cassé révèle sa balise et ses classes. Rejouer l’attaque avec un clic d’arrêt puis sans intervention. Contrôler le blocage temporaire, la reprise de l’accès et chacune des quatre pénalités. Le jury doit pouvoir jouer directement depuis l’URL publique. [Consignes du défi Pingu](docs/defis/defi-pingouin.md)

## GreenSkill

Le livrable est un skill de développement Claude dans `.claude/skills/greenskill-analyser/SKILL.md`. Décrire les demandes qui doivent le déclencher, y compris les demandes d’optimisation en langage naturel, et prévoir l’appel `/greenskill-analyser`. Le skill recherche des coûts imputables au code, mesure leur importance et propose une correction avec vérification du comportement. [Consignes du défi GreenSkill](docs/defis/defi-greenskill.md) · [Documentation Claude Code](https://code.claude.com/docs/en/skills)

**Acceptation.** Vérifier les deux modes de déclenchement dans Claude. Montrer un essai sur le code du musée et une correction sur au moins un projet open source. Le rapport enregistre le projet et sa révision, le scénario, l’environnement et les commandes de mesure, les résultats avant et après sur une métrique pertinente et les tokens consommés pour l’analyse et la correction. Montrer que la vérification fonctionnelle passe après la correction et présenter le coût du skill en regard du gain obtenu.

## Remises

L’agent prépare les pièces et signale les vérifications manquantes. L’équipe valide la version candidate et soumet les rendus.

| Rendu | Pièces et destination |
|---|---|
| Sujet national | Version publique du musée et instructions de lancement. L’équipe vérifie le canal de remise dans son espace de compétition. |
| Curl | Dépôt du défi sur la plateforme avant la fin de la Nuit. Indiquer l’URL racine, trois commandes dans l’ordre de jeu, le nom de l’équipe et une adresse de contact. Le site reste en ligne jusqu’au vendredi 11 décembre 2026. |
| All in | Un ZIP ou un lien Git et un courriel à `defiCGI.nuitdelinfo@gmail.com`. Le guide indique où trouver la fonctionnalité, comment l’utiliser, la mécanique et sa valeur, le fonctionnement de l’IA, les éventuelles références casino et le lancement ou le lien public. |
| Bug dans la matrice | Lien vers l’application fonctionnelle et PDF explicatif à `jgallet@cesi.fr`. Le corrigé détaillé est destiné au jury. |
| Pingu | URL publique du musée donnant accès au jeu depuis l’accueil. |
| GreenSkill | Skill Claude et rapport de démonstration reproductible. L’équipe vérifie le canal de remise dans son espace de compétition. |
