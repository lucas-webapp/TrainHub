# Rapport — module `video` — 16/12/2026 (exploration et écriture du 13 au 16/12, appli v290)

## Résumé
- Testé : les lecteurs YouTube (faux API) dans la **fiche** (onglet « Vidéos », adresses reconnues, départ `?t=`, masquer / afficher, changement d'onglet), sous la **session guidée** (bascule « Vidéos YouTube », ✕ « Fermer la vidéo » / « Réafficher », clavier de la vidéo), les **barres** Temps / Volume / Vitesse, le **plein écran** (reprise après la pause YouTube de Safari, double-clic, repli sur le grand lecteur), l'**ouverture de plusieurs liens**, les **erreurs**, **Paramètres › Vidéos** et le journal des vidéos, le téléphone.
- Résultat : **84 tests (8 fichiers), 542 exécutions sur les 7 projets : 532 réussies (dont les échecs voulus de 4 bugs), 10 ignorées voulues, 0 échoué** (deux passages complets identiques, ≈ 12 min chacun).
- 4 bugs, tous mineurs : **VI-01** (titre de la carte non rafraîchi après renommage du lien), **VI-02** (bouton « Réduire » qui reste après Échap sur le grand lecteur), **VI-03** (barres Temps / Volume / Vitesse de 22 px au téléphone), **VI-04** (Firefox : pas de liseré « la vidéo a le clavier »). Prochain module : `donnees`.

## Environnement
- Émulateurs `demo-trainhub` et serveur de test lancés par moi, arrêtés à la fin. Aucune requête de production (garde-fou : 0). Fichiers de test : uniquement des fichiers suivis par git (`tests/playwright/yt_mock/embed.html` pour le cadre du faux lecteur ; aucun fichier de `tests/playwright/media`).
- **Faux YouTube** (`aide-video.ts`) : remplace l'API de la fixture commune ; il garde un registre dans la page (`window.__yt` : appels reçus, états annoncés, temps / volume / vitesse simulés, vidéos en erreur, API absente ou muette). On vérifie ce que l'appli COMMANDE au lecteur (`playVideo`, `seekTo`, `setVolume`, `setPlaybackRate`…) et ce qu'elle affiche, jamais l'image ni le son. Les états transitoires (lecture → pause YouTube → reprise) sont enregistrés (`historique`) et non guettés.
- Polices de la CI : un test de mise en page simule des polices plus larges (espacement des lettres) et vérifie que les boutons et valeurs restent dans la carte.
- Par projet : chromium, firefox, webkit, edge 80 ; mobile-android, mobile-iphone 71 ; tablette 80 (dont 10 ignorées).

## Ce que l'exploration a appris (comportements à connaître)
- **N'existent pas dans l'appli** (donc non testés) : boucle, repères, chapitres, « aller à un temps » saisi (seule la barre de temps existe), vitesse au-delà de 50-125 %.
- Un lien YouTube va dans l'onglet « Vidéos » ; le **premier** lien ajouté ouvre l'onglet mais les lecteurs restent à afficher (« ▸ Lecteurs YouTube — afficher ») : un lecteur est lourd. Changer d'onglet masque le panneau SANS détruire ni mettre en pause le lecteur ; « masquer » le met en pause ; un rechargement recrée les lecteurs.
- Une carte en erreur (« Cette vidéo ne peut pas être lue ici. » ou « Lecteur YouTube indisponible (hors ligne ?). ») garde son message jusqu'au rechargement : masquer puis afficher ne réessaie pas.
- Sous la session, le réglage « Vidéos YouTube — masquer » est celui de l'appareil (`trainhub.ytShown.v1`) ; le ✕ d'une carte est retenu dans la session (`steps[].hidden = ['link:<id>']`), pas dans l'exercice.
- Avec la vidéo qui a le clavier, l'Espace va à YouTube : la session ne se met pas en pause ; sans métronome ni lecteur audio ouvert, **un seul** Espace suffit à la session (le double appui n'existe qu'avec l'un des deux ouverts).
- Sur écran tactile (sans survol) il n'y a pas de couche de double-clic ; sur iPhone / iPad le volume n'est pas commandé (« appareil »).
- Piège de test : la case à cocher de l'écran des liens est retenue par identifiant de lien SEUL (pas par exercice) : deux exercices dont les liens portent le même identifiant partagent leur case. Avec les vrais identifiants (aléatoires) ce n'est pas un défaut ; l'aide donne des identifiants propres à l'exercice.

## Tests ignorés (limite d'environnement)
- **ENV-VI-01** (7 exécutions, `tablette`) : l'iPad émulé par Playwright (WebKit sous Linux) n'a pas `Element.requestFullscreen` (comme un iPhone) : le plein écran RÉEL n'y est pas vérifiable (l'appli bascule sur le grand lecteur, testé sur tous les projets). À vérifier sur un vrai iPad / Safari.
- 3 exécutions `tablette` ignorées par construction : la couche de double-clic n'existe pas sur écran tactile (voulu ; vérifié par « sur un écran tactile… »).

## À vérifier sur Safari / iPhone
1. La pause que Safari impose à YouTube quand la PAGE met l'iframe en plein écran (la reprise automatique est testée avec un faux lecteur qui l'imite) : bouton « Plein écran » et double-clic, entrée ET sortie.
2. Le plein écran réel sur iPad et le repli « grand lecteur » sur iPhone (Échap n'existe pas : bouton « Réduire »).
3. Le liseré « la vidéo a le clavier » et la prise du clavier par la vidéo (Espace) sous Safari ; sous Firefox il manque (VI-04).
4. Le volume (barre « appareil ») et la vitesse sur iPhone ; le suivi de la barre de temps avec la vraie API YouTube.
5. Le toucher des barres (22 px, VI-03) et des boutons de la carte au pouce.

## Vérifications de fin
- Module `video` : Chromium 78 réussis ; 7 projets en conditions CI (`CI=true`, 2 workers, 0 reprise) : passages 4 et 5 identiques (532 réussis / 10 ignorés / 0 échoué) ; les 3 premiers passages avaient mis au jour des tests à durcir (iOS et volume, état transitoire de la sortie du plein écran, ordre du journal), corrigés.
- `test:e2e:envoi` : Chromium 1 054 réussies / 2 ignorées ; autres projets 2 350 réussies / 114 ignorées + 1 échec intermittent connu `statistiques/graphique.spec.ts:86` iPhone (déjà vu en v287/v289/v290 ; 3/3 verts en rejeu seul, module non touché).
- Bancs historiques et `compte_cloud_test` non rejoués : seul `tests/e2e` a été touché.
- Aucune requête de production ; aucun fichier de l'appli, `compte-cloud.js`, `docs/fichiers-partages.md`, `tests/compte_cloud_test.js`, `tests/_harness.js` touché ; ni commit ni push.

## Bugs (détail dans `tests/reports/bugs.md`)
**VI-01 (mineur) — le titre de la carte ne suit pas le renommage du lien** — Étapes : 1. fiche avec un lien YouTube, onglet « Vidéos » ouvert ; 2. crayon de la puce, taper « Le riff », Entrée. Attendu : la carte s'intitule « Le riff ». Observé : « YouTube » (la puce et l'état enregistré sont à jour) jusqu'à un changement d'onglet. Tous les projets. Test : `fiche-lecteurs.spec.ts` (`test.fail`). Avis : bug de l'appli (`commit()` ne relance pas la synchronisation des médias).

**VI-02 (mineur) — « Réduire » reste après Échap** — Étapes : 1. plein écran refusé ou absent → grand lecteur ; 2. Échap. Attendu : bouton « Plein écran ». Observé : « Réduire » et son icône jusqu'au clic suivant. Écrans > 700 px. Test : `plein-ecran.spec.ts` (`test.fail`). Avis : bug (le gestionnaire d'Échap n'appelle pas `refreshSizeBtn`).

**VI-03 (mineur) — barres de 22 px au téléphone** — Observé : Temps, Volume et Vitesse font 22 px de haut (< 24 px, WCAG 2.5.8). Android et iPhone. Test : `telephone.spec.ts` (`test.fail`). Avis : bug de confort (même famille que MO-04, AU-01).

**VI-04 (mineur) — Firefox : pas de liseré du clavier** — Observé : le focus entre dans l'iframe mais Firefox n'envoie pas `blur` / `focus` à la fenêtre : ni liseré ni ligne de journal. Firefox seulement. Tests : `session-lecteurs.spec.ts` (`test.fail` sur Firefox). Avis : bug cosmétique (l'appli n'écoute que la fenêtre).

## Tests ajoutés (`tests/e2e/video/`, 84)
`aide-video.ts` ; `fiche-lecteurs` 14 ; `barres` 16 ; `plein-ecran` 14 ; `session-lecteurs` 12 ; `liens-session` 7 ; `erreurs` 8 ; `parametres` 8 ; `telephone` 5. Tags : `@video` partout, 27 `@critique`, 2 `@smoke`, 3 `@ordinateur` (blocs de plein écran), `@mobile` (téléphone).
