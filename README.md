# Roberto

De retour de 2046, Roberto veut redonner espoir en exposant les inventions qu’il y a découvertes. Dans ce musée en pixel art à l’ambiance calme, le joueur ouvre des coffres, place les œuvres et agrandit le musée grâce aux revenus de ses expositions. Il peut aussi dépenser sa monnaie du jeu pour lancer la roue de la fortune.

- [Conception du jeu](docs/conception-jeu.md) pour le récit, la grille, l’économie et les événements du casino.
- [Décisions de l’équipe](TASKS.md) pour les choix confirmés et ceux à trancher.
- [Plan de développement](PLAN.md), [spécifications](specs.md) et [architecture](architecture.md) pour l’implémentation et la vérification des défis.
- [Sujet national](docs/Sujet.md) et [consignes des défis](docs/defis/).

## Démarrage local

Installer Node.js 22.14 ou une version ultérieure de la branche 22, 24 ou 26, avec npm. Le module SQLite est livré avec Node.js.

```powershell
npm ci
npm test
npm start
```

Ouvrir [le musée local](http://127.0.0.1:3000/) dans le navigateur. Dans un second terminal Windows, vérifier le rendu texte avec `curl.exe -sL --max-time 10 http://127.0.0.1:3000/`.

La [version publique de Roberto](https://nuit-info-2026-production.up.railway.app/) utilise la même racine pour le navigateur et pour curl. Dans les commandes affichées par l’accueil en texte, remplacer `URL_PUBLIQUE` par `https://nuit-info-2026-production.up.railway.app`.

`HOST` et `PORT` valent respectivement `127.0.0.1` et `3000` par défaut. `DATABASE_PATH` désigne le fichier SQLite et vaut `data/roberto.sqlite` par défaut. Pour une instance hébergée, configurer l’adresse d’écoute demandée par l’hébergeur et utiliser un chemin sur le volume persistant. Les tests utilisent des bases isolées.

## Démonstration locale de S2

`config/progression.json` fixe le solde initial (20 pièces), le prix des cases (10 pièces), l’invention offerte au départ (`initialWork`) et les bornes du délai aléatoire de Pingu (3 à 7 minutes). `config/casino.json` fixe le prix des coffres de la boutique (40, 120 et 300 pièces pour les coffres commun, rare et légendaire).

`node tools/demo-musee.js` charge les 100 fiches du musée et rapproche les inspections de Pingu (40 à 90 secondes). La partie de démonstration est conservée en mémoire jusqu’à l’arrêt du serveur. Ouvrir le musée, ouvrir le coffre commun, placer une œuvre, attendre un versement et une inspection, puis acheter une case en bordure.

Pour régénérer le catalogue à partir de la liste annotée et du manifeste de sprites, lancer `node tools/generer-catalogue.js`. L’option `--prioritaires` écrit la version de test limitée aux 39 fiches `#1`. Relancer la commande sans option pour rétablir les 100 fiches.

Depuis un autre terminal Windows, la première commande rejoue l’accueil officiel. Les trois suivantes consultent le catalogue, une fiche de meuble et la chronologie.

```powershell
curl.exe -sL --max-time 10 http://127.0.0.1:3000/
curl.exe -sL --max-time 10 http://127.0.0.1:3000/expositions
curl.exe -sL --max-time 10 http://127.0.0.1:3000/expositions/pupitre-gpt3-h36
curl.exe -sL --max-time 10 http://127.0.0.1:3000/chronologie
```

Pour la remise, configurer `PUBLIC_URL` avec la racine HTTPS du musée et marquer le meuble retenu par `"kind": "meuble"` dans le catalogue. L’accueil reprend cette adresse dans les trois commandes lorsque chacune tient sur 80 colonnes. Pour une adresse plus longue, remplacer `URL_PUBLIQUE` dans les commandes de l’accueil.

## Démonstration locale de S3

Dans le musée, lisez le guide (bouton « ? »), puis exposez l’invention offerte pour gagner des pièces. Ouvrez ensuite **Casino** dans la barre d’outils.

- **Roue de la fortune.** Un tour coûte 25 pièces par défaut ou consomme un tour gratuit disponible. La roue peut modifier le solde, les revenus, le prix des cases ou la collection. Les chances figurent dans la fenêtre et un coffre gagné s’ouvre aussitôt.
- **Blackjack.** Les événements associés à la victoire et à la défaite sont affichés à gauche de la table. La distribution est gratuite. Une nouvelle mise est tirée après chaque main. Pour la changer avant de jouer, cliquez sur **Changer la mise** (400 pièces par défaut). Le croupier tire sous 17 et reste à partir de 17. Une égalité ne déclenche aucun événement. Fermer la fenêtre suspend la main jusqu’à sa réouverture.

Les pièces, les œuvres et les bonus des deux jeux font partie de la même sauvegarde. Aucun achat en argent réel n’est prévu.

Ouvrez **Enquête** pour les indices. Certaines anomalies demandent au moins deux œuvres obtenues ou exposées. Le corrigé est remis au jury séparément pour préserver la découverte.
