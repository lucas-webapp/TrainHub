# Rapport — module `parametres` — 16/12/2026 (appli v290)

## Résumé
- Testé : le **panneau Paramètres** (sept onglets, ordre, fenêtre), **apparence** (thème Auto / Sombre / Clair, halos, verre et couleur du fond, quatre jeux de couleurs et douze teintes monochromes), **affichage** (taille du texte, densité, compteurs, disposition Finder, Do Ré Mi), **Sessions et Avancé** (durée par défaut, alerte de fin d'exercice, pause en arrière-plan, chrono libre, écran allumé), **images**, **Raccourcis et astuces**, **persistance**, accessibilité et **téléphone**.
- Résultat : **162 tests (10 fichiers + `aide-parametres.ts`), 1 053 exécutions sur les 7 projets : 1 050 réussies (dont les échecs voulus de 3 bugs), 3 ignorées voulues, 0 échoué** (deux passages CI complets identiques, ≈ 19,5 min chacun, `CI=true --workers=2 --retries=0`). `test:e2e:envoi` : Chromium 1 383 réussis ; autres projets (`@smoke|@critique`) 3 077 réussis, 141 ignorés (ENV-FI-01 et tags d'appareil), 5 échecs intermittents HORS module (`outils/progressions.spec.ts:224` Firefox ; `donnees/corbeille.spec.ts:336` et `donnees/export.spec.ts:13` sur iPhone et iPad, sous charge : une première tentative coupée par la limite d'usage avait relancé le 2ᵉ lot à froid), tous verts au rejeu (74 réussis, 6 ignorés, 0 échoué). Aucun échec du module `parametres`.
- 3 bugs mineurs ouverts : **PA-01** (Ctrl + Z avec Paramètres ouvert : le panneau garde l'ancien choix coché), **PA-02** (interrupteurs, listes et groupes de choix sans nom accessible : VoiceOver), **PA-03** (pas de rôle de fenêtre, pas de piège à focus, flèches sans effet sur les onglets). Suite conseillée : module `robustesse` (dernier).

## Environnement
- Émulateurs `demo-trainhub` et serveur de test lancés par moi, arrêtés à la fin. Aucune requête de production (garde-fou : 0). Aucun fichier de test hors git (les images sont des PNG fabriqués dans les tests ; aucun `tests/playwright/media/*`).
- Aucun changement de l'appli (v290), ni de `compte-cloud.js`, `docs/fichiers-partages.md`, `tests/compte_cloud_test.js`, `tests/_harness.js`. Pas de commit ni de push.
- États transitoires : messages enregistrés dès leur création (`surveillerMessages`, repris du module `donnees`) ; oscillateurs Web Audio comptés (`espionnerOscillateurs`) ; verrou d'écran remplacé par un faux (`fauxVerrouEcran`). Aucun `waitForTimeout`.
- Polices de la CI : les mesures de mise en page au téléphone se font avec des polices SIMULÉES plus larges (+ 8 % d'espacement des lettres dans le panneau).
- Par projet : chromium, firefox, webkit, edge, tablette 155 ; mobile-android, mobile-iphone 139 (les 23 tests `@ordinateur` n'y tournent pas, les 7 du téléphone ne tournent que là).

## Ce que l'exploration a appris (comportements à connaître)
- **N'existent pas dans l'appli** (donc non testés) : choix de la **langue** (tout est en français), page « À propos », **version** affichée, **réinitialisation** des réglages.
- Deux familles de réglages : ceux de l'**appareil** (thème, halo, verre, couleur du fond, tailles d'images, son d'alerte, écran allumé, ordre des onglets, place et taille des fenêtres : `localStorage`, jamais dans l'état synchronisé, ils ne changent pas la date de l'état) et ceux de l'**état synchronisé** (`settings.appearance` : jeu de couleurs, taille du texte, densité, disposition, compteurs, métronome ; `settings.prefs` : durée par défaut, chrono libre, alerte, noms de notes…). Un appareil neuf qui reçoit l'état garde les seconds et retrouve ses propres premiers.
- L'onglet ouvert est retenu en mémoire seulement : après rechargement c'est toujours « Affichage », même si on l'a déplacé ailleurs dans la rangée.
- Le choix d'un jeu de couleurs recolore AUSSI les chapitres existants de tous les espaces ; un chapitre créé ensuite prend la couleur suivante du jeu actif.
- « Nom des notes » ne change que l'outil Gammes (et les dés) ; « Taille du texte » ne change que la colonne des dossiers.
- Ctrl + Z agit même quand une fenêtre est ouverte, et défait aussi un réglage de l'état (pas un réglage d'appareil) : voir PA-01.

## Problèmes
### PA-01 — annuler un réglage ne rafraîchit pas le panneau (mineur)
- **Étapes** : 1. Paramètres › Affichage › Densité › « Compacte ». 2. Ctrl + Z.
- **Attendu** : « Confortable » coché. **Observé** : la page et l'état reviennent à « Confortable », mais « Compacte » reste coché dans le panneau (idem pour une liste : « Durée par défaut »).
- **Navigateur** : Chromium observé, tests en échec attendu sur les 5 projets de bureau. **Trace** : `test-results/` des tests `persistance.spec.ts` « annuler… ». **Avis** : bug de l'appli (le panneau est construit une fois, l'annulation ne le redessine pas).
### PA-02 — réglages sans nom accessible (mineur)
- **Étapes** : ouvrir Paramètres, lire l'arbre d'accessibilité. **Attendu** : chaque interrupteur / liste / groupe porte le nom de sa ligne. **Observé** : `switch`, `combobox`, `radiogroup` sans nom (VoiceOver dirait « interrupteur » sans dire lequel). **Tests** : `accessibilite.spec.ts` ×3 (`test.fail`). **Avis** : bug de l'appli (`aria-labelledby` manquant).
### PA-03 — clavier : pas de fenêtre, pas de piège à focus, flèches sans effet (mineur, à arbitrer)
- **Étapes** : ouvrir Paramètres, appuyer sur Tab ; sur un onglet, appuyer sur →. **Observé** : le focus ressort derrière le voile ; le panneau n'a pas `role=dialog` ; l'onglet ne change pas. Tab + Entrée / Espace fonctionnent. **Tests** : `accessibilite.spec.ts` ×3 (`test.fail`). **Avis** : même cause pour toutes les fenêtres de l'appli (`openModal`).

## Tests ajoutés (`tests/e2e/parametres/`)
- `panneau.spec.ts` (25, dont 3 petits écrans) : ouverture, inventaire des 7 onglets, fermeture, onglet retenu, ordre à la souris, déplacement et taille de la fenêtre.
- `theme.spec.ts` (16) : thème, halos, verre, couleur du fond. `couleurs.spec.ts` (26) : jeux et teintes. `affichage.spec.ts` (12) : texte, compteurs, densité, disposition, notes.
- `sessions-avance.spec.ts` (36) : durée, alerte (4 délais, 6 sons), pause en arrière-plan, chrono libre, écran allumé. `images.spec.ts` (10). `raccourcis.spec.ts` (11). `persistance.spec.ts` (10, dont 2 `test.fail` PA-01). `accessibilite.spec.ts` (9, dont 6 `test.fail`). `telephone.spec.ts` (7, `@mobile`).
- Tags : `@parametres` partout, 79 `@critique`, 1 `@smoke`, 23 `@ordinateur`, `@mobile` pour le téléphone.

## Tests ignorés
- 3 exécutions (webkit, tablette, mobile-iphone) du test « la taille … se voit sur l'image décodée » : **ENV-FI-01** déjà documenté (WebKit sous Linux refuse un Blob dans IndexedDB). La demande de hauteur (`--img-h`) est vérifiée sur tous les projets sans image.

## À vérifier sur Safari / iPhone (non prouvé ici)
- Thème Auto qui suit l'appareil en direct, couleur de la barre du navigateur (`theme-color`), pas d'éclair du mauvais thème au chargement.
- Effet verre dépoli (flou) et halos : rendu réel.
- « Garder l'écran allumé » avec le vrai verrou d'écran ; « Petite fenêtre » (image dans l'image) ; alerte de fin d'exercice audible.
- Rangée d'onglets des Paramètres au doigt (sept onglets, défilement), polices réelles.
- Observé une fois sur WebKit/Linux, non élucidé : après l'ouverture puis la fermeture d'une fenêtre (Paramètres ou Corbeille), le PREMIER clic sur « Enregistrer » de l'éditeur de session, juste après la saisie du nom, n'a produit aucun événement `click` (mousedown et mouseup arrivent). À regarder à la main sur Safari ; le module `session` n'en a jamais été gêné.
