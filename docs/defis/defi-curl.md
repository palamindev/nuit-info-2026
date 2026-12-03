# Curl moi ça
## Description

Votre application a un site. Donnez-lui un terminal.

Pour ce défi, le jury n'ouvrira pas de navigateur. Il tapera une commande et lira ce qui s'affiche :

curl -sL --max-time 10 https://votre-site

À cette adresse, un navigateur doit toujours voir votre site normal. curl, lui, doit recevoir votre application en version terminal : du texte mis en page sur 80 colonnes, pas du HTML.

Ce n'est pas un second projet. C'est la même application, avec le même contenu et les mêmes données, servie à un autre client. Le défi se greffe sur votre réponse au sujet national, quel qu'il soit.

Une application qui sépare ses données de leur affichage reçoit une version terminal en quelques heures. Si la vôtre ne les sépare pas, vous le saurez avant le lever du soleil.

Quatre conseils techniques :

    Reconnaissez le client avec les en-têtes User-Agent et Accept : curl n'annonce pas text/html.
    Répondez en text/plain; charset=utf-8.
    Un hébergement purement statique ne répond pas différemment selon le client. Prévoyez une fonction côté serveur.
    Testez avec le vrai curl, depuis un autre réseau que le vôtre. Certains hébergeurs bloquent les clients en ligne de commande. Sous Windows, tapez curl.exe.

## Elements attendus

Quatre paliers. Le premier est éliminatoire, les trois autres rapportent les points.

    L'accueil. La commande officielle sur la racine renvoie du texte : le nom de l'application, son propos en trois lignes et la liste des commandes disponibles. Aucune balise HTML.
    Le parcours. Au moins trois écrans accessibles par leur chemin, par exemple curl https://votre-site/quiz, avec le vrai contenu de votre application.
    L'interaction. Au moins une action qui modifie l'état, par exemple curl -d "reponse=b" https://votre-site/quiz/2. Son effet se voit ensuite côté terminal et côté web.
    Le panache. Couleurs, tableaux, ASCII, animation. Surprenez le jury.

Les règles :

    Chaque commande répond en moins de 10 secondes. Une animation sans fin sera coupée à 10 secondes.
    Affichage sur 80 colonnes, en UTF-8. Les couleurs ANSI sont autorisées.
    Aucune authentification pour les écrans présentés.
    Le site reste en ligne jusqu'au vendredi 11 décembre, date limite de publication des résultats.
    Pas de contenu choquant.

Barème sur 20 :

    L'accueil : éliminatoire. Du texte sur la racine, lisible, avec la liste des commandes.
    Le parcours : 6 points. Trois écrans ou plus, contenu réel, navigation claire.
    L'interaction : 6 points. Une action qui change l'état, visible des deux côtés.
    Le panache : 6 points. Mise en page, couleurs, inventivité.
    Le lien avec le sujet national : 2 points. La version terminal sert le propos de l'application.

En cas d'égalité, la lisibilité à 80 colonnes départage.

Le jury travaille en deux temps. Il lit d'abord une copie enregistrée de vos réponses, où seules les couleurs sont rendues. Les animations sont regardées en direct pour les dix meilleures équipes. Soignez donc l'écran fixe avant l'animation.
Mode de restitution

Dans le dépôt du défi sur la plateforme, avant la fin de la Nuit :

    L'adresse de la racine de votre application.
    Trois commandes curl à essayer, dans l'ordre où vous voulez que le jury les lance.
    Le nom de l'équipe et une adresse de contact pour la remise du lot.

Pas de vidéo, pas de dossier. Si la commande officielle ne renvoie pas de texte sur la racine, le rendu n'est pas évalué.