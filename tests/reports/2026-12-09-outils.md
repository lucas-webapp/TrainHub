# Rapport — module `outils` — 09/12/2026 (exploration et écriture du 04 au 09/12)

## Résumé
- Testé : les outils de musique — Gammes et arpèges (liste, tonique, 61 gammes et arpèges, manche basse / basse 5 cordes / guitare, clavier de piano), Harmonie (degrés, triades / tétrades / extensions, fenêtre « Affichage », progressions de la bibliothèque, création / copie / modification / suppression de ses grilles, lecteur de grille), Aides (cercle des quintes), dé de gammes et dé d'harmonie (tirage sans remise, réglages, préréglages, historique), téléphone.
- Résultat : **152 tests (11 fichiers), 1 006 exécutions sur les 7 projets, 0 échoué, 0 ignoré.** Passage 2 : 1 006 réussies sur 1 006 ; passage 1 : 1 005 + 1 échec intermittent sur Chromium (« Annuler » de la création d'une progression, 1 fois sur ≈ 2 000 ; 40 rejeux sur 40 réussis ; le test rejoue désormais le clic, sans rien retirer de la vérification). `npm run test:e2e:envoi` : Chromium 877 réussis (2 ignorés d'autres modules), 6 autres projets 1 960 réussis (64 ignorés d'autres modules), 0 échec. Un seul bug : **OU-01** (mineur, à arbitrer).
- Suite conseillée : arbitrer OU-01 ; passer au module `audio` (accordeur, enregistreur, lecteur audio) ; confirmer sur Safari / iPhone les points listés plus bas.

## Environnement
- Émulateurs `demo-trainhub` (Auth 9199, Firestore 8180) et serveur de test (8937) lancés par moi, arrêtés à la fin. Session `playwright-cli` fermée. Sortie audio factice (PulseAudio) active pour les tests e2e, arrêtée pour les bancs.
- Production : la fixture commune fait échouer tout test qui enverrait une requête vers un domaine Firebase de production ; aucun test n'a échoué pour cela.
- Par projet : chromium, firefox, webkit, edge, tablette 142 exécutions ; mobile-android, mobile-iphone 148 (10 tests `@mobile` en plus, 4 `@ordinateur` en moins). Tags : `@outils` partout, 74 `@critique` sur ordinateur (81 sur téléphone), 1 `@a11y`, `@ordinateur` (4 : clic à côté, voile, déplacement de la fenêtre, fermeture du dé), `@mobile` (10 : le menu « Outils de musique » et tout `telephone.spec.ts`).
- Les longues boucles (toutes les gammes dans plusieurs tonalités) sont marquées `test.slow()` (délai ×3) : WebKit les faisait dépasser 45 s ; aucune vérification n'a été retirée.

## Ce que l'exploration a appris (comportements à connaître)
- Chaque outil est une fenêtre flottante posée sur un **voile** : un clic à côté ou Échap la ferme, on ne peut en ouvrir qu'un à la fois (le voile couvre la barre). Au téléphone : menu « Outils de musique » (Gammes, Harmonie, Aides, Accordeur), fenêtre plein écran.
- Réglages **par appareil** : `trainhub.scalesPrefs.v1` (Gammes + son dé), `trainhub.harmonyPrefs.v1` (Harmonie : tonique, gamme, taille, tempo, lecteur, affichage, niveau du dé) ; l'instrument de l'Harmonie est retenu **par espace** (`instByWs`). Les progressions perso voyagent avec les données du compte (`settings.harmProgs` de l'état).
- Le tirage des dés est **sans remise par dimension** : un sac par dé (`trainhub.diceBag.v1`). 12 tirages = les 12 tonalités ; 4 tirages = les 4 gammes de base ; mais deux tirages entiers (tonalité + gamme) peuvent se répéter. Au dé d'harmonie les consignes puisent dans un sac qui dépend de la grille tirée (6 ou 7 consignes selon qu'il s'agit d'une gamme harmonisée) : pas d'exigence « 7 de suite ». Nombre de tirages possibles = tonalités × grilles × types d'accords × consignes (vérifié aux 4 niveaux : 1 092, 2 880, 2 880, 11 520).
- « Derniers tirages » garde les tirages **précédents** (le dernier est affiché au-dessus), 12 au plus. Un accord ajouté à une progression s'insère **après la case sélectionnée**. Une copie d'une grille de la bibliothèque garde son niveau (« Niveau 2 · Perso »).
- Genre annoncé dans le résumé : « Triade » (3 notes), « Tétrade » (4), « Arpège » (5), « Pentatonique », sinon « Gamme ».
- Théorie vérifiée par calcul indépendant : aucun écart sur les 61 gammes / arpèges (notes, orthographe à une lettre par degré), les cases de chaque corde sur les trois manches, le piano, les accords de 21 gammes harmonisées en triades et en tétrades (symboles, numéraux, notes), le cercle des quintes (angles, relatives, armures).
- Note, pas un bug : l'écriture d'une double altération diffère selon l'endroit (« B𝄫 » pour une note, « ♭♭7 » pour un intervalle, « 𝄫VII » pour un numéral) ; et un même tirage peut écrire sa tonique « D♯ » (gamme) et « E♭ » (mode) : c'est la règle « tonique la moins altérée » appliquée gamme par gamme (sujet « graphie des enharmoniques » resté ouvert, voir `CLAUDE-TRAINHUB.md`).

## Vérifications de fin
- 7 projets, deux passages : 1 005 puis 1 006 réussies sur 1 006 (voir résumé). `npm run test:e2e:envoi` : 0 échec.
- 34 bancs historiques, sans PulseAudio : 1 386 PASS / 1 FAIL au premier passage — banc `son` (« l'élément audio est remplacé par un neuf »). Rejoué trois fois : 75 / 0, 75 / 0, puis 74 / 1 sur une autre vérification de timing (« une page gelée 3,6 s est notée dans le journal »). Ni l'appli ni les bancs n'ont changé depuis la v288 : intermittence de timing de ce banc (déjà vue le 23/11), sans lien avec le module `outils`. `compte_cloud_test.js` : 49 / 0.

## Bug (détail dans `tests/reports/bugs.md`)
**OU-01 (mineur, à arbitrer) — la liste des degrés est une « listbox » sans flèches** — Étapes : 1. ouvrir Harmonie (vue Degrés) ; 2. mettre le focus sur un accord (Tab) ; 3. appuyer sur →. Attendu : l'accord suivant est choisi (motif ARIA d'une listbox). Observé : rien ne se passe (Tab + Entrée ou le clic fonctionnent). Appareil : tous (Chromium observé). Test : `harmonie-degres.spec.ts` (`test.fail`, 7 projets). Avis : bug d'accessibilité de l'appli, sans gravité.

## Tests ignorés
Aucun (`test.fixme` : aucun). WebKit sous Linux ne limite rien dans ce module.

## À vérifier sur un vrai Safari / iPhone
- Le son du lecteur de grille (échantillons de piano, clic, swing) : on vérifie l'état affiché (Lecture / Arrêter, accord en cours, temps, fin de grille), jamais le signal.
- Le défilement du manche au doigt et le glisser de la fenêtre (simulés par la souris ou le tap).
- Le rendu des symboles musicaux ♭ ♯ 𝄫 ø ° dans la police de Safari / iOS (on lit le texte, pas l'image).
- OU-01 avec le clavier de Safari (réglage « Navigation au clavier »).

## Non couvert
- Accordeur (module `audio`) ; son du lecteur (module `metronome` pour le journal du son).
- Dés : « Affecter à des exercices… », renommer / déplacer / supprimer un préréglage (clic droit), onglets de préréglages, « Copier » le tirage (presse-papiers), sous-réglages « Progressions possibles », « Consignes possibles », « Aide affichée », « Consignes pour » (autres instruments) du dé d'harmonie, « Réglage » du dé d'un exercice (module `fiche`).
- Harmonie : sélection d'une portion par glisser ou Maj + clic (le test passe par deux touchers), taille et poignées de la fenêtre.
- Instruments autres que la basse pour les consignes ; piano en grille de progression au lecteur.

## Tests ajoutés (tests/e2e/outils/)
- (ordinateur / téléphone) `ouvrir.spec.ts` 14 / 12 · `gammes.spec.ts` 11 · `manche.spec.ts` 16 · `cercle-quintes.spec.ts` 8 · `harmonie-degres.spec.ts` 17 · `harmonie-affichage.spec.ts` 15 · `progressions.spec.ts` 18 · `lecteur.spec.ts` 13 · `de-gammes.spec.ts` 18 / 17 · `de-harmonie.spec.ts` 12 · `telephone.spec.ts` 0 / 9 (`@mobile`) — 152 tests distincts. Aide : `aide-outils.ts` (oracle de théorie `GAMMES`, `hauteur`, `intervalleDe`, `qualiteAccord`, `numeral` ; lecteurs `lireManche`, `lireClavier`, `lireDegres`, `lireResume`).
- Rejouer les `@critique` : `npx playwright test tests/e2e/outils --grep @critique` (émulateurs lancés).
