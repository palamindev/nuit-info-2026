# Décisions créatives de l’équipe

Le [document de conception](docs/conception-jeu.md) reprend le brainstorming du 3 décembre 2026. Pour chaque fiche, indiquez le responsable, le choix validé et les éléments transmis pour le développement. Une décision ultérieure de l’équipe remplace le choix précédent.

### H1 Concept et parcours

- **Validé.** Le personnage principal s’appelle *Roberto*. L’accueil du jeu a une ambiance de musée calme en pixel art et introduit l’histoire par les souvenirs de Roberto. Roberto, de retour après avoir découvert un avenir meilleur, il veut redonner espoir en refaisant des inventions dont il a oublié la fabrication. La machine qu’il a rapportée fournit des inventions et des créations contre de l’argent. Il les expose dans un musée récupéré auprès d’un individu douteux.
- **Style graphique validé le 3 décembre 2026.** L’équipe a validé le style du [pack de sprites](docs/sprites/README.md) : vue de dessus légèrement inclinée, cases de 16 × 16 pixels affichées à 32 × 32 sans lissage, palette commune bois, crème et gris doux, contours nets et ombres simples. Les emprises des œuvres, provisoires sur une case, et les noms des raretés de coffres restent à fixer en [H6](#h6-mécanique-casino) et [H8](#h8-grille-et-progression).
- **Récit et parcours.** Voir le [texte d’accueil](docs/conception-jeu.md#histoire-et-accueil). Après l’introduction, le joueur prend en main le musée puis peut consulter la fiche d’une œuvre. Le contenu des fiches relève de [H2](#h2-fiches-du-musée).
- **Débloque.** Mise en page publique du musée et intégration des défis dans le parcours en [S2](PLAN.md#s2-jeu-du-musée-et-curl) et [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · Validé

### H2 Fiches du musée

- **Décision à prendre.** Choisir les réussites à exposer entre 2006 et 2046, leur ordre dans le premier parcours, les périodes, les sets d’œuvres et les suites d’inventions. Définir les raretés si H6 les utilise.
- **À transmettre.** Pour chaque fiche, le titre, l’année, le texte, le statut historique ou fictif, les sources pour les faits, la période, les cases occupées dans le musée, les liens éventuels avec d’autres œuvres et sets, et les médias et leurs crédits s’il y en a.
- **Débloque.** Intégration du catalogue commun web et terminal en [S2](PLAN.md#s2-jeu-du-musée-et-curl).
- **Responsable / statut.** À attribuer · À décider
- **Choix validé et liens.** À renseigner

### H3 Action partagée

- **Décision à prendre.** Choisir une action de gestion dont l’effet apparaît sur la même partie depuis le navigateur et le terminal.
- **À transmettre.** Le geste, ses conditions, son effet et un exemple avant et après. Pistes à discuter · placer une œuvre, acheter une case adjacente ou jouer un tour de casino.
- **Débloque.** Contrat et intégration de l’action publique en [S2](PLAN.md#s2-jeu-du-musée-et-curl).
- **Responsable / statut.** À attribuer · À décider
- **Choix validé et liens.** À renseigner

### H4 Jeu Pingu

- **Acquis.** Pingu évalue le musée et attribue les étoiles lors de l’inspection prévue en [H8](#h8-grille-et-progression). L’équipe envisage qu’il lance aussi le mini-jeu.
- **Décision à prendre.** Imaginer ce que Pingu doit accomplir et comment les éléments HTML de l’accueil servent au mini-jeu.
- **À transmettre.** Une partie racontée du début à la fin, les commandes, les conditions de réussite ou de fin et le visuel de Pingu fourni ou validé par KPS.
- **Débloque.** Implémentation du jeu sur l’accueil en [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · Rôle de Pingu validé, mini-jeu à décider

### H5 Enquête

- **Décision à prendre.** Choisir les anomalies à glisser dans la visite et les indices que le visiteur utilisera pour les comprendre.
- **À transmettre.** Pour chaque anomalie, sa description, son emplacement, la raison de sa présence dans l’histoire, l’indice observable et la résolution attendue. Indiquer le nombre total pour le dossier jury.
- **Débloque.** Intégration de l’enquête et rédaction de son dossier en [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · À décider
- **Choix validé et liens.** À renseigner

### H6 Mécanique casino

- **Acquis.** Les coffres sont la mécanique centrale de progression et débloquent les œuvres. La roue de la fortune est payante en monnaie du jeu et déclenche un événement aléatoire. Le [tableau des événements](docs/conception-jeu.md#coffres-et-roue-de-la-fortune) reprend les pistes de l’équipe.
- **Décision à prendre.** Préciser comment la machine, payante dans le récit de [H1](#h1-concept-et-parcours), donne accès aux coffres et comment obtenir le premier. Fixer les raretés, leur contenu et le traitement des doublons. Fixer le prix d’un tour, les événements de la roue et leurs probabilités. Préciser le traitement des résultats indisponibles et, selon les événements retenus, les tours gratuits, les effets temporaires et la progression après une perte.
- **À transmettre.** Un exemple d’obtention et d’ouverture de coffre, puis un tour de roue complet avec son prix, la liste des issues retenues et ce que le joueur peut faire ensuite.
- **Débloque.** Intégration des coffres dans la progression en [S2](PLAN.md#s2-jeu-du-musée-et-curl) et de la roue en [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · Coffres et roue validés, paramètres à décider

### H7 Adaptation All in

- **Décision à prendre.** Après avoir essayé la mécanique jouable de H6, choisir le moment où l’IA locale intervient et ce qu’elle améliore pour le visiteur.
- **À transmettre.** Les choix ou autres signaux dont l’IA peut se servir, ce qu’elle doit adapter, et deux exemples avec des résultats attendus différents.
- **Débloque.** Intégration et démonstration de l’IA sans clé en [S3](PLAN.md#s3-défis-intégrés-au-musée).
- **Responsable / statut.** À attribuer · À décider
- **Choix validé et liens.** À renseigner

### H8 Grille et progression

- **Validé.** Zone initiale de 5 × 5 et agrandissement sans limite prédéfinie derrière la porte d’entrée. Les couloirs ont deux cases de large et une longueur variable. Les autres cases forment les salles. Les œuvres occupent une ou plusieurs cases d’une salle et doivent être accessibles depuis l’entrée pour compter.
- **Revenus et inspection.** Les revenus sont crédités automatiquement toutes les secondes ou toutes les cinq secondes selon les mesures. Pingu annonce l’inspection, dialogue, commente chacun des cinq critères et donne une note totale qui peut comporter des décimales. Voir l’[inspection de Pingu](docs/conception-jeu.md#inspection-de-pingu).
- **Valeurs déléguées.** L’[équilibrage initial](config/equilibrage.json) contient les seuils, modificateurs et cumuls. L’intervalle de départ est de cinq secondes. Le bonus lié à la note est défini par une seule fonction dans le code de jeu prévu.
- **À préciser pour l’intégration.** Fixer le déclencheur et la fréquence de l’inspection ainsi que le solde de départ en cohérence avec le premier coffre de [H6](#h6-mécanique-casino).
- **Débloque.** Mise en œuvre des règles définitives de construction et de revenus en [S2](PLAN.md#s2-jeu-du-musée-et-curl). Les structures de données, l’affichage et les tests peuvent avancer avec des fixtures.
- **Responsable / statut.** À attribuer · Grille, revenus et inspection validés, déclencheur et solde de départ à préciser
