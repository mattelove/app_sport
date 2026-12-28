# app_sport

App web perso pour visualiser des séances de muscu. Un seul utilisateur, surtout sur ordinateur.
Mise en ligne par GitHub Pages depuis `main` : https://mattelove.github.io/app_sport/
Données et connexion : Supabase.

## Fichiers

- `index.html` : la page unique (connexion, navigation, pages)
- `style.css` : tout le style, valeurs en variables CSS
- `js/config.js` : URL et clé publishable de Supabase (publiques)
- `js/calculs.js` : charges, regroupements, semaines, graduations, minutes d'EMOM, formats des nombres et des dates
- `js/demo.js` : séances inventées du mode démo
- `js/donnees.js` : lecture des séances, dans la base ou dans la démo, une fois par connexion et pour toutes les pages
- `js/panneau.js` : panneau latéral, commun à toutes les pages
- `js/seances.js` : liste des séances et détail d'une séance
- `js/graphiques.js` : nuage de points, barres et calendrier d'un exercice, en SVG, avec leur bulle
- `js/exercices.js` : liste des exercices et historique d'un exercice
- `js/auth.js` : connexion, déconnexion, messages d'erreur, démarrage de l'app
- `js/navigation.js` : pages et adresses `#exercices`, `#seances`, `#calendrier`
- `supabase/schema.sql` : structure et sécurité de la base, à coller dans l'éditeur SQL de Supabase ; peut être relancé sans perte

## Règles

- Répondre en français, simplement.
- Pas de framework, de dépendance ni d'outil sans demander.
- Dépôt public : aucun mot de passe, clé secrète, adresse e-mail ni donnée réelle.
- Travailler sur une branche, et n'envoyer sur `main` qu'après accord : `main` est l'app en ligne.
- Ne pas changer la structure de la base sans demander : des séances y sont aussi écrites depuis l'extérieur.
- La charge est le lest uniquement, jamais le poids du corps. Totaux et moyennes sont calculés à l'affichage, jamais enregistrés.

## À savoir

- Mode démo : `?demo=1` affiche des données inventées, sans connexion ni appel à Supabase. S'en servir pour vérifier l'affichage.
- EMOM : 1 série = 1 minute. Dans un superset en EMOM, les exercices alternent d'une minute à l'autre.
- Chemins relatifs partout : l'app est servie depuis `/app_sport/`.
- `user_id` se remplit seul pour un utilisateur connecté. Depuis l'éditeur SQL ou avec une clé secrète, il faut l'indiquer.
