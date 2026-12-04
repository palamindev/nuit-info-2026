# Architecture du musée

Une instance Express sert le jeu du musée en HTML et en texte depuis les mêmes routes. Le serveur lit un seul catalogue et garde l’état des parties dans SQLite sur un disque persistant. Le navigateur utilise HTML, CSS et des modules JavaScript pour les interactions. Le socle local part de Node.js 22.14.

## Composants

| Composant | Responsabilité |
|---|---|
| Application Express dans `src/` | Câblage HTTP, choix du format, chargement du catalogue, rendu et raccordement au stockage. Séparer la construction de l’application du démarrage du serveur pour les tests. |
| Catalogue dans `content/` | Données éditoriales approuvées, versionnées en JSON et validées au démarrage. Les deux rendus lisent les mêmes fiches. |
| Équilibrage dans `config/equilibrage.json` | Intervalle des versements, seuils, facteurs, règles de cumul et cibles de l’inspection. Le serveur lit et valide la configuration au démarrage. |
| Progression dans `config/progression.json` | Solde de départ, prix des cases, attribution du coffre commun et bornes du délai aléatoire entre les inspections. Le démarrage standard valide les valeurs. |
| Casino dans `config/casino.json` | Raretés, poids de tirage, nombre d’œuvres par coffre, traitement des doublons, prix des coffres de la boutique (`chests.shop`), coût du tour et paramètres des événements. Valider les clés d’événement et de rareté, les paramètres d’effet et les poids au démarrage. Calculer les probabilités en divisant chaque poids par le total de son tirage. |
| Mini-jeu de Pingu dans `config/pingu.json` | Vitesse de marche, durée d’un coup, délai sans coup au-delà duquel une attaque est abandonnée, durée du blocage et zoom imposé. L’attaque n’a pas de limite de coups : elle s’arrête au clic du joueur ou quand il ne lui reste qu’une invention. |
| Enquête dans `config/enquete.json` | Délai initial, espacement des créneaux, durée d’affichage et récompense. Le serveur fixe le début de l’enquête par partie et valide le type et le numéro du créneau au signalement. |
| Service de jeu côté serveur | Lit le catalogue et l’état de la partie. Il vérifie et applique l’ouverture des coffres, le placement, l’achat de cases et les effets des événements communs à la roue et aux mini-jeux. |
| Gabarits et ressources web | Express produit le HTML et sert les médias, le CSS et les modules JavaScript de `public/`. Le navigateur affiche la grille et relie les œuvres à leurs fiches. Le catalogue et la navigation de base sont lisibles avec JavaScript désactivé. L’écran du musée est rendu par `src/museum-view.js` et animé par `public/museum.js`. |
| Rendu terminal | Produit le texte UTF-8 à partir du catalogue partagé. Il présente notamment la description d’un meuble. Le retour à la ligne tient compte de la largeur affichée et les tableaux sont lisibles sans couleur. |
| Stockage SQLite | `node:sqlite` enregistre l’état des parties. Chaque action validée écrit dans une transaction. Les tests utilisent une base isolée. |

## État d’une partie

- **Catalogue.** Les œuvres ont des identifiants stables. Le catalogue relie les œuvres aux périodes, aux suites d’inventions et, selon les règles confirmées, aux ensembles et raretés.
- **Carte.** La porte d’entrée et son orientation servent de référence pour identifier les cases derrière le seuil. Le stockage contient la zone initiale de 5 × 5 et les cases achetées par coordonnées, sans allouer la grille entière. Identifier les couloirs de deux cases de large et déduire les salles des composantes connexes restantes. Conserver les liens distincts si plusieurs couloirs relient les mêmes salles.
- **Placement.** Le catalogue indique les cases occupées par chaque œuvre relativement à sa case d’ancrage. Le serveur valide l’emprise entière dans une salle, l’absence de chevauchement et l’accès à toutes les œuvres depuis l’entrée. Il parcourt les cases libres reliées par un bord. Une œuvre est accessible si au moins une case libre atteignable borde son emprise.
- **Gestion.** La partie conserve les coffres disponibles, les œuvres débloquées et leur placement, le solde, le dernier intervalle de revenu crédité et le rapport de la dernière inspection de Pingu, qui date sa visite. La note en étoiles et ses cinq critères sont recalculés en direct à chaque lecture et alimentent le bonus de revenu. Les prix de zones modifiés, les tours gratuits ou les autres effets sont conservés selon les règles retenues. Un effet temporaire retenu conserve son échéance dans la partie pour survivre à un redémarrage.

Le serveur calcule les gains et effectue les tirages. Les tests fournissent des tirages et une horloge contrôlés. Un achat valide modifie ensemble le solde et l’état de la case. Une transaction consomme le coffre, attribue les œuvres et crédite la compensation des doublons. Lors d’un tour payant, la même transaction couvre le débit et les effets immédiats de l’événement. Pour les mini-jeux, le serveur conserve la mise acceptée jusqu’à la fin de la partie et applique une seule fois l’effet associé à l’issue.

Les anomalies sont des variations d’affichage. Associer chaque occurrence récompensable à un identifiant et à une échéance. Le serveur vérifie l’occurrence et enregistre le crédit de monnaie et la résolution dans une seule transaction.

Le serveur actualise l’accessibilité et le taux de revenu lors d’un changement qui les affecte. À chaque versement, il enregistre dans la même transaction le crédit et l’intervalle couvert pour éviter un double versement. Une fonction unique `getStarIncomeMultiplier(stars)` applique le bonus de Pingu, de valeur initiale `1 + stars * 0.1`. Les autres multiplicateurs et leurs cumuls viennent du fichier JSON. `evaluate` renvoie aussi `details` : par salle, la base, les bonus de période, l’encombrement et les bonus possibles ; pour le musée, les facteurs de note, d’époque complète et de suites. Le sous-total des salles multiplié par le multiplicateur du musée donne le taux affiché dans la fenêtre Bonus.

## Données et routes

Une fiche possède un identifiant stable utilisable dans une URL, un titre, une année comprise entre 2006 et 2046, un texte et un statut historique ou fictif. Les sources et médias sont fournis avec les fiches concernées. Le champ facultatif `sources` contient des couples `{label, url}` dont l’URL HTTP ou HTTPS est affichée dans les deux rendus. Valider l’unicité des identifiants et trier la chronologie par année puis par identifiant. Échapper les textes et attributs insérés dans le HTML.

Le champ facultatif `images` contient des objets `{src, alt, credit}`. Les fichiers PNG, JPEG, WebP ou AVIF sont servis depuis `public/media/` ou `public/sprites/`. Indiquer leur chemin web dans `src`, un texte alternatif dans `alt` et le crédit dans `credit` quand il y en a un. Le terminal reprend le texte alternatif et le crédit.

| Méthode et route | Comportement commun aux deux rendus |
|---|---|
| `GET /` | Présente *Roberto* et donne accès au jeu et aux fiches. Le HTML introduit l’histoire par les souvenirs de Roberto et accueille Pingu. Le texte présente le propos en trois lignes et les commandes disponibles. |
| `GET /expositions` | Présente les fiches du catalogue et leurs liens. |
| `GET /expositions/:id` | Affiche la fiche, notamment la description d’un meuble. Un identifiant inconnu donne une réponse 404. |
| `GET /chronologie` | Donne un accès aux fiches par année. |

Exprimer la préférence de format via `Accept`. Lorsqu’il manque ou ne différencie pas les formats, choisir le texte pour un `User-Agent` curl et le HTML pour les autres clients. Respecter les poids et les formats explicitement refusés. Répondre 406 si aucun format public n’est accepté. Servir `text/plain; charset=utf-8` ou `text/html; charset=utf-8` et indiquer `Vary: Accept, User-Agent` sur les réponses négociées. Le serveur lit l’origine HTTPS facultative `PUBLIC_URL` au démarrage pour afficher les commandes de remise dans l’accueil terminal.

Pour les formulaires de gestion web, le service valide les champs et la cible, puis applique la modification dans une transaction SQLite. Après validation, la réponse HTML redirige en 303 vers l’écran qui montre l’effet. Une requête invalide reçoit une erreur claire et laisse l’état intact. Désactiver la mise en cache des réponses qui affichent l’état de la partie.

Le catalogue accepte les métadonnées de jeu `footprint` (décalages entiers `{x, y}` dont l’ancre `{x: 0, y: 0}`), `period` (identifiant de période), `sets` et `sequences` (listes d’identifiants). Une fiche sans emprise occupe une case. La valeur `kind: "meuble"` permet de citer la commande de cette fiche dans l’accueil terminal.

| Route de gestion HTML | Contrat |
|---|---|
| `GET /` (HTML) | Redirige en 303 vers `/musee`. Le format texte garde l’accueil terminal. |
| `GET /musee` | Restaure ou crée la partie identifiée par un cookie de session. La grille occupe tout l’écran, sous une barre d’état (horloge, solde, revenu, note en étoiles, bouton « ? » du guide) et au-dessus d’une barre d’outils. Le guide (histoire puis fonctionnalités, page par page) s’ouvre au centre à la première visite. La dernière ouverture de coffre (`lastOpening`, avec un identifiant) s’affiche au centre et n’est animée qu’une fois. La boutique, la réserve (grille de sprites : un clic lance le placement) et les bonus sont des fenêtres flottantes, Pingu est un PNJ dont le rapport s’affiche en bulles de discussion. Sans JavaScript, les fenêtres s’ouvrent par leur ancre et les formulaires restent utilisables. |
| `GET /musee/solde` | Renvoie le solde de la partie. Le navigateur le relit selon l’intervalle d’équilibrage quand un revenu est actif. |
| `POST /musee/placements` | Place ou déplace l’`oeuvre` sur la `case` d’ancrage, au format `x,y`. |
| `POST /musee/boutique` | Achète un coffre de la `rarete` demandée au prix de `chests.shop`, l’ouvre aussitôt et redirige vers `/musee#ouverture`. Un solde insuffisant reçoit une réponse 409. |
| `POST /musee/reinitialiser` | Efface la sauvegarde de la partie ; la lecture suivante repart du solde et de l’invention de départ. |
| `POST /musee/cases` | Achète une case verrouillée adjacente, aux coordonnées `x` et `y`, derrière le seuil. |
| `POST /musee/roue` | Tire un événement, consomme le tour gratuit ou débite le prix, puis redirige vers la fenêtre Roue. Un solde insuffisant reçoit une réponse 409. |
| `POST /musee/roue/oeuvre` | Ajoute l’`oeuvre` choisie parmi celles de la période proposée et consomme le choix. |
| `POST /musee/blackjack` | Applique le `coup` (`deal`, `hit`, `stand` ou `reroll`) au `tour` courant et redirige vers le blackjack. Une requête répétée, un coup impossible ou un solde insuffisant reçoit une réponse 409. |
| `POST /musee/pingu` | Mini-jeu de Pingu. `action=start` ouvre une attaque et rend son jeton dans `data-attack-token` ; `action=strike` avec le `tour` et la `cible` (`work:<id>`, `cell:<x>,<y>`, `balance`, `clock`, `income` ou `zoom`) applique la pénalité, date le blocage dans `pinguBlocks` et clôt l’attaque s’il ne reste qu’une invention, que Pingu ne prend jamais ; `action=stop` clôt l’attaque. Une cible encore bloquée ou invalide, une attaque close ou restée 60 secondes sans coup reçoit une réponse 409. |
| `POST /musee/anomalies` | Crédite la récompense de l’`occurrence` active du `type` indiqué une seule fois. Une occurrence périmée ou déjà signalée reçoit une réponse 409. |
| `GET /musee/etat` | Renvoie la barre d’état, les bonus, le rapport de Pingu et l’occurrence active dans un fragment HTML que le navigateur actualise sans recharger le musée. |

Avec JavaScript, le navigateur envoie les formulaires de gestion avec `fetch`, suit la redirection 303 et remplace les régions `data-region` de la page (barre d’état, grille, fenêtres, barre d’outils, Pingu). Les fiches, le catalogue et la chronologie s’ouvrent dans une fenêtre flottante à partir du HTML des routes publiques. Les actions se font à la souris : glisser pour déplacer la carte, molette pour zoomer, glisser-déposer ou clic puis clic pour placer une œuvre, clic sur une case verrouillée pour l’acheter.

Le calcul des salles détecte les bandes rectilignes de deux cases, bordées de vide sur leurs côtés et ouvertes aux deux extrémités. Chaque bande conserve ses deux liens. L’achat propose les cases en bordure de la zone construite. La porte est au nord et la case sous le seuil reste libre.

Le serveur rattrape les intervalles révolus à la lecture du solde ou avant une action. Il conserve les fractions et calcule les revenus au prorata quand le taux change entre deux versements. Une échéance de Pingu est enregistrée en base et le premier accès après l’échéance produit le rapport et tire le prochain délai. La partie reprend après fermeture de la page ou redémarrage du serveur. Le démarrage standard charge le catalogue généré à partir de la liste annotée et du manifeste de sprites.

## IA et exploitation

- **All in.** Le serveur conserve la main de blackjack, les cartes restantes, la mise et le jeton du prochain coup dans la sauvegarde SQLite. Seules les cartes visibles sont rendues en HTML. La stratégie JavaScript du croupier évalue sa main et décide de tirer ou de rester. La roue et le blackjack appellent le même service pour appliquer un événement. [Décision H7](TASKS.md#h7-adaptation-all-in)
- **Déploiement.** Démarrer avec `npm start`, configurer `PORT` et placer la base sur le volume persistant via `DATABASE_PATH`. Initialiser le schéma au démarrage sans effacer les données. Signaler une erreur de démarrage si la base ne peut pas être ouverte. Exclure les fichiers SQLite et la configuration locale du dépôt.
- **Vérification.** Tester le lancement, la négociation de contenu derrière HTTPS, les requêtes des deux clients et la persistance après redémarrage. Vérifier les réponses de l’URL publique avec le vrai curl depuis un autre réseau.
