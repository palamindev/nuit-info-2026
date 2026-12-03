# Spécifications du musée et des défis

Les critères ci-dessous décrivent le rendu attendu. Les choix éditoriaux et les règles de jeu seront complétés à partir des décisions validées dans [TASKS.md](TASKS.md). Le [plan](PLAN.md) indique quand chaque chantier peut démarrer.

## Musée des réussites de l’humanité

Le jeu s’appelle *Roberto*. L’accueil en pixel art présente les souvenirs de Roberto et son projet de musée. Le joueur peut ensuite aménager le musée, consulter les fiches et parcourir la chronologie. Le [texte d’accueil](docs/conception-jeu.md#histoire-et-accueil) reprend l’histoire validée en [H1](TASKS.md#h1-concept-et-parcours).

**Acceptation.** Depuis l’accueil, atteindre une fiche, comprendre la réussite présentée et revenir au jeu sur mobile puis au clavier. Vérifier la lisibilité des titres, l’ordre du focus et l’accès aux commandes du parcours. Les fiches s’inscrivent dans la période 2006–2046 et distinguent les événements historiques des projections fictives. [Sujet national](docs/Sujet.md)

## Gestion du musée

Les règles du jeu sont décrites dans le [document de conception](docs/conception-jeu.md). Les valeurs de départ sont dans [le fichier d’équilibrage](config/equilibrage.json).

- **Grille.** Démarrer avec une zone de 5 × 5 et une porte d’entrée. Vérifier la détection des salles sur une carte avec deux couloirs de longueurs différentes entre les mêmes salles. Chaque couloir fait deux cases de large. Acheter une case derrière la porte au-delà de la zone de départ et vérifier qu’une case devant la porte est refusée.
- **Coffres.** Obtenir et ouvrir un coffre selon les règles de [H6](TASKS.md#h6-mécanique-casino). Vérifier que l’ouverture attribue les œuvres prévues par le résultat, qu’elles apparaissent dans l’inventaire et peuvent être placées. Une seconde tentative avec le même coffre laisse l’inventaire intact.
- **Placement.** Placer une œuvre débloquée d’une case et une autre de plusieurs cases dans une salle. Retrouver leurs fiches. Refuser un chevauchement, une emprise dans un couloir ou une pose qui rend une œuvre inaccessible depuis l’entrée. Une pose invalide laisse l’état intact. Si une œuvre est inaccessible quand on relit la carte, l’exclure des revenus et des bonus d’exposition.
- **Revenus.** Vérifier que le solde est crédité sans action du joueur à chaque intervalle. Vérifier que les règles de cumul et les seuils suivent le JSON. Utiliser des exemples avec et sans regroupement par période, encombrement, suite d’inventions exposée, collection d’époque complète et note en étoiles.
- **Inspection.** Lancer un événement d’inspection, suivre l’annonce et les bulles de Pingu puis vérifier la note et le commentaire pour chacun des cinq critères. Le total peut comporter des décimales. Vérifier que cette note est conservée et que le bonus s’applique aux revenus suivants.

### Équilibrage initial

Une œuvre accessible rapporte par défaut une unité par seconde. Chaque salle est évaluée sur ses œuvres accessibles. À partir de deux œuvres d’une même période, ces œuvres reçoivent un bonus ×1,20. Au-delà de quatre œuvres, un malus ×0,80 s’applique à la salle. Une suite d’inventions exposée dans le musée et une époque entièrement débloquée apportent respectivement ×1,15 et ×1,25 au total du musée. Par défaut, le JSON limite le bonus de période à une période par salle, en privilégiant celle qui rapporte le plus, et les bonus de suite et d’époque complète à une application chacun. Les facteurs applicables au même montant se multiplient. Avec un cumul configuré en `add`, additionner leurs écarts par rapport à 1 et appliquer le facteur obtenu, borné à zéro.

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

- **Accueil éliminatoire.** La commande `curl -sL --max-time 10 URL_PUBLIQUE` affiche le nom du musée, son propos en trois lignes et la liste des commandes disponibles. La même adresse ouverte dans un navigateur affiche l’accueil HTML. Sous Windows, utiliser `curl.exe`.
- **Parcours.** Ouvrir trois écrans supplémentaires distincts à partir de la liste des commandes. Vérifier que chacun présente un contenu réel du musée, qu’il permet de poursuivre la visite et que les réponses et erreurs terminal restent lisibles en UTF-8 sur 80 colonnes, avec ou sans couleur. Prévoir une mise en page statique soignée pour la première lecture du jury. Toutes les commandes répondent en moins de dix secondes. Les écrans publics sont accessibles sans compte et exempts de contenu choquant.
- **Action.** Une fois [H3](TASKS.md#h3-action-partagée) validé, consigner le chemin du `POST`, le moyen d’ouvrir la même partie dans les deux clients, les champs admis, l’état modifié, l’écran où le résultat apparaît et une commande complète. Depuis curl, agir puis vérifier l’effet sur le navigateur. Refaire le test dans l’autre sens. Une saisie invalide ne modifie pas l’état.
- **Vérification publique.** Rejouer la commande officielle et les commandes de démonstration depuis un autre réseau. Vérifier la persistance de l’action après redémarrage lors d’un test de déploiement.

[Consignes du défi Curl moi ça](docs/defis/defi-curl.md)

## All in sur l’expérience utilisateur

Le joueur accède à la roue de la fortune depuis le jeu de gestion. Il dépense de la monnaie du jeu pour lancer un tour qui déclenche un événement aléatoire. Les événements retenus en [H6](TASKS.md#h6-mécanique-casino) influent sur les collections, l’agrandissement ou l’économie du musée. [H7](TASKS.md#h7-adaptation-all-in) intervient quand cette première version est jouable et définit les signaux et l’adaptation attendue de l’IA locale sans clé.

**Acceptation.** Lancer un tour payant depuis le musée, vérifier le débit, lire le résultat et constater son effet dans la partie. Vérifier qu’un tour payant est refusé avec un solde insuffisant et laisse la partie intacte. Tester chaque issue retenue avec un tirage contrôlé et vérifier l’échéance de trois minutes si un modificateur temporaire est retenu. Avec deux jeux d’entrées approuvés, vérifier que les choix du joueur produisent des adaptations différentes et pertinentes. Le guide du jury explique l’intervention de l’IA et permet de rejouer ces cas. Il recense les références casino supplémentaires présentes dans le jeu. [Consignes du défi All in](docs/defis/defi-all_in.md)

## Bug dans la matrice

La visite contient une ou plusieurs anomalies discrètes intégrées à l’univers. Le visiteur dispose d’indices qui l’amènent à les identifier. [H5](TASKS.md#h5-enquête) définit chaque anomalie, les indices et la façon de résoudre l’enquête.

**Acceptation.** Une personne qui découvre le musée peut suivre les indices et expliquer les anomalies sans lire le corrigé. Les anomalies demandent de l’observation, s’intègrent à la visite et leur résolution est accessible. Le PDF pour le jury présente brièvement le musée et précise, pour chaque anomalie, sa description, son emplacement et son intention narrative. Il indique le nombre total d’anomalies. [Consignes du défi Bug dans la matrice](docs/defis/defi-bug_matrice.md)

## Pingouin prend la page

Le joueur trouve Pingu de KPS sur la page principale dans le rôle de contrôleur du musée. L’[inspection](docs/conception-jeu.md#inspection-de-pingu) fait partie de la gestion. Pingu pourrait aussi lancer le mini-jeu. [H4](TASKS.md#h4-jeu-pingu) définit ses règles et le rôle des éléments HTML de la page principale.

**Acceptation.** Depuis l’accueil déployé, lancer une partie et jouer jusqu’à son issue dans un navigateur courant. Vérifier la présence de la mascotte et montrer quels éléments HTML de la page servent aux mécaniques du jeu. Rejouer la partie avec les commandes annoncées par l’interface. Le jury peut accéder au jeu directement depuis l’URL, sans installation ni configuration. [Consignes du défi Pingu](docs/defis/defi-pingouin.md)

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
