# Architecture du musée

Une instance Express sert le jeu du musée en HTML et en texte depuis les mêmes routes. Le serveur lit un seul catalogue et garde l’état des parties dans SQLite sur un disque persistant. Le navigateur utilise HTML, CSS et des modules JavaScript pour les interactions. Le socle local part de Node.js 22.14.

## Composants

| Composant | Responsabilité |
|---|---|
| Application Express dans `src/` | Câblage HTTP, choix du format, chargement du catalogue, rendu et raccordement au stockage. Séparer la construction de l’application du démarrage du serveur pour les tests. |
| Catalogue dans `content/` | Données éditoriales approuvées, versionnées en JSON et validées au démarrage. Les deux rendus lisent les mêmes fiches. |
| Équilibrage dans `config/equilibrage.json` | Intervalle des versements, seuils, facteurs, règles de cumul et cibles de l’inspection. Le serveur lit et valide la configuration au démarrage. |
| Service de jeu côté serveur | Lit le catalogue et l’état de la partie. Il vérifie et applique les actions des deux clients, notamment l’ouverture des coffres, le placement, l’achat de cases et les événements de la roue. Les contrôleurs HTML et terminal partagent ce service. |
| Gabarits et ressources web | Express produit le HTML et sert les médias, le CSS et les modules JavaScript de `public/`. Le navigateur affiche la grille et relie les œuvres à leurs fiches. Le catalogue et la navigation de base sont lisibles avec JavaScript désactivé. |
| Rendu terminal | Produit le texte UTF-8 à partir du même catalogue et de la même partie. Il présente l’état et le résultat de l’action du défi curl. Le retour à la ligne tient compte de la largeur affichée et les tableaux sont lisibles sans couleur. |
| Stockage SQLite | `node:sqlite` enregistre l’état des parties. Chaque action validée écrit dans une transaction. Les tests utilisent une base isolée. |

## État d’une partie

- **Catalogue.** Les œuvres ont des identifiants stables. Le catalogue relie les œuvres aux périodes, aux suites d’inventions et, selon les règles confirmées, aux ensembles et raretés.
- **Carte.** La porte d’entrée et son orientation servent de référence pour identifier les cases derrière le seuil. Le stockage contient la zone initiale de 5 × 5 et les cases achetées par coordonnées, sans allouer la grille entière. Identifier les couloirs de deux cases de large et déduire les salles des composantes connexes restantes. Conserver les liens distincts si plusieurs couloirs relient les mêmes salles.
- **Placement.** Le catalogue indique les cases occupées par chaque œuvre relativement à sa case d’ancrage. Le serveur valide l’emprise entière dans une salle, l’absence de chevauchement et l’accès à toutes les œuvres depuis l’entrée. Il parcourt les cases libres reliées par un bord. Une œuvre est accessible si au moins une case libre atteignable borde son emprise.
- **Gestion.** La partie conserve les coffres disponibles, les œuvres débloquées et leur placement, le solde, le dernier intervalle de revenu crédité et le rapport de la dernière inspection de Pingu. Le rapport contient les cinq notes et le total. Les prix de zones modifiés, les tours gratuits ou les autres effets sont conservés selon les règles retenues. Un effet temporaire retenu conserve son échéance dans la partie pour survivre à un redémarrage.

Le serveur calcule les gains et effectue les tirages. Les tests fournissent des tirages et une horloge contrôlés pour vérifier les événements, les échéances et les calculs confirmés. Un achat valide modifie ensemble le solde et l’état de la case. L’ouverture d’un coffre consomme le coffre et attribue les œuvres dans une seule transaction. Lors d’un tour payant, le serveur vérifie le solde et applique le débit et les effets immédiats de l’événement dans la même transaction.

Le serveur actualise l’accessibilité et le taux de revenu lors d’un changement qui les affecte. À chaque versement, il enregistre dans la même transaction le crédit et l’intervalle couvert pour éviter un double versement. Une fonction unique `getStarIncomeMultiplier(stars)` applique le bonus de Pingu, de valeur initiale `1 + stars * 0.1`. Les autres multiplicateurs et leurs cumuls viennent du fichier JSON.

## Données et routes

Une fiche possède un identifiant stable utilisable dans une URL, un titre, une année comprise entre 2006 et 2046, un texte et un statut historique ou fictif. Les sources et médias sont fournis avec les fiches concernées. Valider l’unicité des identifiants et trier la chronologie par année puis par identifiant. Échapper les textes et attributs insérés dans le HTML.

| Méthode et route | Comportement commun aux deux rendus |
|---|---|
| `GET /` | Présente *Roberto* et donne accès au jeu et aux fiches. Le HTML introduit l’histoire par les souvenirs de Roberto et accueille Pingu. Le texte présente le propos en trois lignes et les commandes disponibles. |
| `GET /expositions` | Présente les fiches du catalogue et leurs liens. |
| `GET /expositions/:id` | Affiche la fiche et ses données partagées lorsqu’elles s’appliquent. Un identifiant inconnu donne une réponse 404. |
| `GET /chronologie` | Donne un accès aux fiches par année. |
| `POST` · chemin défini après [H3](TASKS.md#h3-action-partagée) | Reçoit les mêmes champs de formulaire (`application/x-www-form-urlencoded`) depuis le navigateur et curl. Documenter le chemin, l’accès à une même partie, les champs et l’effet dans [specs.md](specs.md#curl-moi-ça) avant d’intégrer l’action publique. |

Exprimer la préférence de format via `Accept`. Lorsqu’il manque ou ne différencie pas les formats, choisir le texte pour un `User-Agent` curl et le HTML pour les autres clients. Respecter les poids et les formats explicitement refusés. Répondre 406 si aucun format public n’est accepté. Servir `text/plain; charset=utf-8` ou `text/html; charset=utf-8` et indiquer `Vary: Accept, User-Agent` sur les réponses négociées.

Sur un `POST`, le service valide les champs et la cible, puis effectue une seule mutation dans SQLite. Après validation de la transaction, la réponse HTML redirige en 303 vers l’écran qui montre l’effet. La réponse terminal confirme l’action et indique la commande de vérification. Un nouveau `GET` affiche l’état à jour dans les deux formats. Une requête invalide reçoit une erreur claire dans son format et laisse l’état intact. Désactiver la mise en cache des réponses qui affichent cet état.

## IA et exploitation

- **All in.** Intégrer d’abord la mécanique casino. Ajouter ensuite un module JavaScript local qui reçoit les signaux définis en [H7](TASKS.md#h7-adaptation-all-in) et adapte le parcours ou le jeu. Fixer les entrées, la sortie observable et les exemples dans les spécifications après validation de H7. Le module reste testable avec des données d’entrée fixes et fonctionne sans clé.
- **Déploiement.** Démarrer avec `npm start`, configurer `PORT` et placer la base sur le volume persistant via `DATABASE_PATH`. Initialiser le schéma au démarrage sans effacer les données. Signaler une erreur de démarrage si la base ne peut pas être ouverte. Exclure les fichiers SQLite et la configuration locale du dépôt.
- **Vérification.** Tester le lancement, la négociation de contenu derrière HTTPS, les requêtes des deux clients et la persistance après redémarrage. Vérifier les réponses de l’URL publique avec le vrai curl depuis un autre réseau.
