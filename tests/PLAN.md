# Plan des tests Playwright (`@playwright/test`) — TrainHub

État : **phases 1 à 4 faites (23/11/2026) ; phase 5 (couverture intégrale) EN COURS — module `outils` ☑ le 09/12/2026 ; prochain module : `audio` (`session` reste ◐ : voir § 3, ligne 4).** Plan validé par l'utilisateur le 23/11 (§ 8).
Validation phase 4 : `@smoke` vert sur les 7 projets (VM et CI, https://github.com/lucas-webapp/TrainHub/actions/runs/45262782406) ; garde-fou éprouvé (requête de production
bloquée → test en échec ; projet sans `demo-` refusé) ; testeur : rapport `tests/reports/latest.md` ; vidéos du smoke : https://claude.ai/artifact/LCAUcZ53M5ocBrShSBqHxF.
**L'utilisateur a autorisé (23/11) l'enchaînement automatique de la phase 5, sans qu'il le redise** ; il fera des `/clear` : tout l'état doit rester ICI et dans
`CLAUDE-TRAINHUB.md` (« Suite à faire »). Après un module : Chromium vert, `@smoke` + `@critique` verts sur les 7 projets, PLAN à jour, push sur `main` ET
`structure-dossiers`, CI verte, point de 3 lignes à l'utilisateur.
**Bugs corrigés en v285 (27/11/2026, sur demande de l'utilisateur)** : ST-01 à ST-04, MZ-01, MZ-02, SY-01, SY-03 (leurs tests ne sont plus en `test.fail` ; voir `tests/reports/bugs.md`).
**Lot 2 corrigé en v286** : BI-02, BI-03, FI-01, FI-02, SE-01, ME-01, LI-01, D-01 (BI-01 laissé ouvert : comportement à arbitrer).
*Lot 2 vérifié (03/12/2026)* : modules touchés sur 7 projets, 2 passages (5 077 puis 5 078 réussis ; seul échec : `metronome/journal-son.spec.ts:119`, intermittence WebKit du « Son de secours » déjà présente en v285) ; `test:e2e:envoi` vert ; 34 bancs 1 387 PASS / 0 FAIL ; `compte_cloud_test` 49 / 0.
*Lot 3 livré en v287 (03/12/2026)* : icônes de rangement dans la barre latérale + vue Artistes en liste ; D-01 corrigé pour de bon ; tests `tests/e2e/morceaux/rangement-lateral.spec.ts` (6 tests), 16 tests existants adaptés, banc `morceaux` adapté.
*Lot 3 / v287 vérifié (04/12/2026)* : morceaux+demarrage+mobile+bibliotheque+fiche, 7 projets, 2 passages verts (2 212 réussis) ; `test:e2e:envoi` : Chromium 730 réussis, 6 autres projets 1 488 réussis, 2 échecs intermittents rejoués verts (`fiche/metronome-objectif.spec.ts:87` Firefox 6/6, `statistiques/graphique.spec.ts:86` iPhone 8/8) ; 34 bancs 1 387 PASS / 0 FAIL ; `compte_cloud_test` 49 / 0.
*Lot 4 (v288, 04/12/2026)* : analyse des bascules d'affichage du métronome (sonde sur Chromium : épingler, détacher, Paramètres, redimensionnement 1440 ↔ 900 ↔ 390, rotation, écran Session) : toutes déjà continues depuis ME-01 (v286) ; aucune correction de code ; 5 tests de non-régression `tests/e2e/metronome/continuite.spec.ts`. Vérifs : voir la ligne suivante.
*Lot 4 / v288 vérifié (04/12/2026)* : module metronome, 7 projets, 2 passages (503 puis 502 réussis, 5 ignorés voulus ; seuls échecs = `journal-son.spec.ts` WebKit, intermittence connue) ; `test:e2e:envoi` vert (Chromium 735, autres projets 1 502) ; 34 bancs 1 387 PASS / 0 FAIL ; `compte_cloud_test` 49 / 0.
*Lot 5 (v289, 09/12/2026)* FAIT : BI-01 (focus gardé) et BI-05 (défilement conservé, `render()`), tests `bibliotheque/defilement.spec.ts` + `morceaux/defilement.spec.ts`, docs. VÉRIFIÉ : ces tests + `exercices.spec.ts` sur chromium/webkit/iphone/android. RESTE : modules bibliotheque, morceaux, mobile, fiche, session, statistiques sur 7 projets ×2, `test:e2e:envoi`, 34 bancs, `compte_cloud_test`.
*v289 vérifié (10/12/2026)* : BI-01, BI-05. Modules bibliotheque+morceaux+mobile+fiche+session+statistiques, 7 projets, 2 passages (3 911 réussis ; 1 échec `mobile/tactile.spec.ts:141` iPhone, test corrigé, 16/16 verts) ; `test:e2e:envoi` : Chromium 880, autres projets 1 971, 1 échec intermittent `outils/progressions.spec.ts:224` Firefox (6/6 verts en rejeu, module non touché) ; 34 bancs 1 387 PASS / 0 FAIL ; `compte_cloud_test` 49 / 0.
*v290 vérifié (13/12/2026)* : repère des éléments ouverts + « N ouverts · Tout replier » (`renderOpenBar`, compensation du défilement). Modules bibliotheque+morceaux+mobile+fiche+session+statistiques, 7 projets, 2 passages verts (3 961 réussis chacun) ; `test:e2e:envoi` : Chromium 887, autres projets 2 007 + 1 échec intermittent connu `statistiques/graphique.spec.ts:86` iPhone (déjà vu en v287/v289, vert en module et rejoué seul) ; 34 bancs 1 387 PASS / 0 FAIL ; `compte_cloud_test` 49 / 0.
*Module `outils` vérifié (09/12/2026)* : 7 projets, 2 passages (1 005 + 1 échec intermittent durci, puis 1 006 réussis sur 1 006) ; `test:e2e:envoi` vert (Chromium 877 réussis, 6 autres projets 1 960 réussis, 0 échec) ; 34 bancs sans PulseAudio : 1 386 PASS + 1 FAIL au premier passage (banc `son`, vérification de timing différente à chaque fois : rejoué 75 / 0 deux fois, 74 / 1 une fois sur un autre contrôle de timing ; ni l'appli ni le banc n'ont changé : intermittence connue de ce banc) ; `compte_cloud_test` 49 / 0.
Avancement : 10 modules sur 16 faits (`demarrage`, `bibliotheque`, `fiche`, `libre`, `metronome`, `synchro`, `mobile`, `morceaux`, `statistiques`, `outils`), 1 en cours (`session`, ◐ après le lot 2).
Ce fichier est la mémoire de ce chantier : le sous-agent `testeur-e2e` y lit l'état de chaque module ; après un `/clear`, c'est ici qu'on reprend
(« Reprends la phase 5 » → § 3, premier module qui n'est pas ☑).
Référence reprise : l'infrastructure d'HarmoHub (`lucas-webapp/HarmoHub`, branche `claude/harmohub-travail-Claude`, `tests/PLAN.md` § 9), lue le 23/11.

## 1. Reconnaissance (23/11/2026)

✔ = vérifié dans la VM. ≈ = supposé.

### Environnement (la même VM qu'HarmoHub)
- ✔ Node 22.22, Java 21.0.12 (assez pour `firebase-tools`), Playwright 1.63.0 **en global** avec Chromium seul (`/opt/pw-browsers`) ; c'est lui que
  les bancs utilisent (`NODE_PATH=/opt/node22/lib/node_modules`). Absents du dépôt : `package.json`, `@playwright/test`, `firebase-tools`, `.github/`,
  `.claude/settings.json`, `.claude/agents/`, `.gitignore` à la racine. Seul `.claude/commands/reprise.md` existe.
- ✔ Réseau :

| Domaine | Rôle | État |
|---|---|---|
| `registry.npmjs.org` | paquets npm | ouvert |
| `cdn.playwright.dev` (et miroirs) | Firefox, WebKit pour Playwright | ouvert (autorisé dans l'environnement) |
| `packages.microsoft.com` | Microsoft Edge | ouvert |
| `storage.googleapis.com` | archive de l'émulateur Firestore | ouvert |
| `www.gstatic.com` | SDK Firebase chargé par l'appli | **BLOQUÉ** |
| `www.youtube.com` | lecteur YouTube intégré (`iframe_api`) | **BLOQUÉ** |
| `fonts.googleapis.com` | police Plus Jakarta Sans | ≈ bloqué (police de repli) |
| `firestore.googleapis.com` | **PRODUCTION** Firebase | **joignable** : le garde-fou est indispensable |

### Application
- ✔ **Stack** : PWA statique, JavaScript « vanille » sans build ni framework : `index.html` (125 lignes), `script.js` (≈ 27 100 lignes, une seule IIFE,
  **aucune variable globale** exposée : l'état se relit dans `localStorage["trainhub.v1"]`), `style.css` (≈ 5 500 lignes), `compte-cloud.js` (partagé),
  `firebase-config.js`, `sw.js` (**service worker** : cache `trainhub-v283`, cache du piano), `manifest.json`, `jspdf`, `lamejs`, `audio/piano/*.mp3`.
- ✔ **Branche qui publie le site** : GitHub Pages publie **`structure-dossiers`** (276 déploiements « pages build and deployment », tous sur cette branche).
  `main` en est jusqu'ici une copie identique (consigne de `CLAUDE-TRAINHUB.md` : pousser sur les deux). Il n'existe pas de `claude/trainhub-travail-Claude`.
- ✔ **Firebase** :
  - SDK **compat 10.13.2**, chargé **par `script.js`** (fonction `loadFirebaseThenInit`, ligne ≈ 9117), **pas par `index.html`** : adresse
    `https://www.gstatic.com/firebasejs/10.13.2/` écrite en dur, chargement différé (`requestIdleCallback`, ≤ 1,5 s) après le premier affichage ;
  - `firebase-config.js` est chargé **après** le SDK, par le même code ; projet de production **`lucas-apps-479b9`** (partagé avec HarmoHub et TabHub), slug `trainhub` ;
  - moteur de synchro **propre à TrainHub** (dans `script.js`, « synchro cloud (Firebase) », ≈ 8 768-9 130) — il n'utilise pas `synchro-cloud.js` ;
  - `initializeApp(FIREBASE_CONFIG)` puis `firebase.auth()`, `firebase.firestore()`, `onAuthStateChanged` ; connexion **Google** par `signInWithPopup`.
- ✔ **Services réellement utilisés** : **Auth** (Google) et **Firestore** seulement. Documents, tous sous `users/{uid}/apps/…` (donc couverts par les règles) :
  `trainhub` (l'état entier, écrasé en bloc, le plus récent gagne, écoute `onSnapshot`), `trainhub-log-AAAA-MM` (journal des séances, un lot par mois,
  fusionné), `trainhub-img-<id>` (captures ≤ 700 Ko, en base64), `trainhub-file-<cid>-<n>` (fichiers joints découpés). Ni Storage, ni Functions, ni Analytics.
- ✔ **Deux modes** : sans connexion (tout dans `localStorage` + IndexedDB pour les captures et fichiers) ; avec connexion (synchro). Sans compte, la
  fenêtre d'accueil de `compte-cloud.js` (`#cloud-guard-modal`) est proposée une fois par onglet ; « Ne plus me le proposer » = `compteCloud.trainhub.nePlusProposer`.
- ✔ **Son** : métronome Web Audio (ordonnanceur dans un Worker), lecteur de fichiers audio, lecteur d'harmonie (échantillons de piano **locaux**),
  sons de secours `<audio>`. **Micro** (`getUserMedia`) : accordeur et enregistreur rapide. **YouTube** : lecteurs intégrés sous la session.
  Autres API : Wake Lock, IndexedDB, `ResizeObserver`, glisser-déposer, presse-papiers, export PDF (jsPDF), MP3 (lamejs).
- ✔ **Mises en page** : téléphone **≤ 700 px** (`.phone-only`, barre des chapitres, menu « ⋯ », bouton « Outils de musique ») ; métronome épinglé
  en bas sous 1 100 px, à droite au-dessus. L'iPad Pro 11 en paysage (1 194 px) a la mise en page ordinateur.
- ✔ **Sélecteurs** : 187 `aria-label` dans `script.js`, des `title` partout, des `id` stables dans `index.html` ; **aucun `data-testid`**.
- ✔ **Bancs existants** : 34 bancs `tests/playwright/trainhub_<nom>_test.js` (Node + Playwright, Chromium, harnais `tests/_harness.js`), lancés par
  `tests/playwright/lancer.sh` (≈ 15 min, serveur :8765 et faux YouTube :8766) + `tests/compte_cloud_test.js` (composant partagé, empreinte SHA-256).
  **Aucune CI** (pas de `.github/`). `lancer.sh` rend toujours le code 0 (il filtre la sortie).
- ✔ **Les bancs ne contactent pas la production** — **mesuré le 23/11** : les 34 bancs + `compte_cloud_test` ont été rejoués avec un espion (chargé par
  `NODE_OPTIONS`, sans modifier aucun banc) qui note chaque requête vers un domaine Google ou Firebase. Résultat : **0 requête partie vers Firestore,
  Auth (`identitytoolkit`, `securetoken`), `firebaseapp`, `firebaseio` ou `web.app`**. Seules sortent les polices Google (`fonts.googleapis.com`,
  `fonts.gstatic.com`, sans rapport avec Firebase). Le SDK (`www.gstatic.com/firebasejs/**`) est tenté par chaque banc puis interrompu ; seul `trainhub_compte`
  reçoit une réponse, celle de son FAUX SDK. (Une première mesure, qui n'accrochait pas la copie de Playwright du dépôt, ne voyait rien : refaite et corrigée.)
- ✔ **Piège : la sortie audio factice change le résultat d'un banc.** Avec PulseAudio (`pactl load-module module-null-sink`, nécessaire à Firefox pour les tests
  e2e), le banc `preset` échoue sur 3 vérifications (« aucun contexte audio neuf créé (1 → 2) », journal, « Précédent » : même contexte) ; **sans PulseAudio,
  il passe (22 / 22)**. L'appli n'a pas changé (aucun diff de `script.js`). Conséquences : les bancs se lancent **sans PulseAudio** (`pulseaudio --kill` avant
  `lancer.sh`), le workflow `bancs.yml` n'en démarre pas, et c'est consigné comme **à confirmer** dans `tests/reports/bugs.md` (B-01) : avec une sortie audio,
  appliquer un préréglage pendant la lecture crée un contexte audio de plus, ce que le banc dit ne pas devoir arriver. Le banc `son` a aussi échoué une fois sur
  une vérification (« lancement suivant : clics sur un contexte neuf ») au premier passage avec PulseAudio, puis réussi (75 / 75) au second : à surveiller.

### Ce qui diffère d'HarmoHub
| HarmoHub | TrainHub | Adaptation |
|---|---|---|
| SDK Firebase dans des `<script>` de `index.html` | SDK chargé par `script.js` (adresse en dur), après le premier affichage | le serveur de test réécrit **l'adresse dans `script.js`** à la volée (au lieu du HTML) ; même contrôle de version |
| `firebase-config.js` chargé avant le SDK | chargé **après** le SDK | la configuration de test enveloppe `initializeApp` aussitôt chargée : ça marche dans les deux ordres |
| `synchro-cloud.js` partagé | moteur propre, documents multiples (état, journal mensuel, captures, fichiers) | le module `synchro` vérifie les 4 familles de documents |
| pas de service worker | `sw.js` met **tout** en cache (y compris `firebase-config.js`) | service worker **bloqué** dans tous les tests, sauf un test PWA dédié (Chromium) |
| `window.app` pour relire l'état | rien d'exposé | on relit `localStorage["trainhub.v1"]` et l'écran (boîte noire) |
| rupture de mise en page à 900 px | à **700 px** pour les tags (mesuré le 26/11 : barre du haut « téléphone » jusqu'à 760 px, colonne latérale dès 880 px) | mêmes tags `@ordinateur` / `@mobile` ; mêmes projets (aucun n'est entre 700 et 880 px ; un téléphone COUCHÉ, si : module `mobile`) |
| Tone.js en ligne | piano local, mais **YouTube** et **micro** | faux lecteur YouTube (`tests/playwright/yt_mock_api.js`, déjà écrit pour les bancs) servi partout ; faux micro (Chromium, Edge, Firefox) |
| branche de travail `claude/harmohub-travail-Claude` | publication par `structure-dossiers`, `main` recopiée | on pousse sur les deux ; CI sur `structure-dossiers` (D1) |
| la session s'ouvre dans le dépôt | jusqu'ici dans **HarmoHub**, TrainHub à côté ; désormais directement sur TrainHub | hook `SessionStart` + consigne de repli (D8) |
| ports 8936 / 8080 / 9099 | les deux dépôts sont dans la même VM | ports propres : appli **8937**, Firestore **8180**, Auth **9199** (D3) |

## 2. Constat → conséquence → choix

| Constat | Conséquence | Choix |
|---|---|---|
| Site statique sans `package.json` | rien où installer `@playwright/test`, `firebase-tools` | `package.json` **réservé aux tests** (dépendances de développement seulement), `node_modules/` ignoré. Ces fichiers ne sont ni chargés ni mis en cache par l'appli |
| SDK en dur dans `script.js`, `gstatic` bloqué | l'appli ne peut pas parler aux émulateurs dans la VM | `scripts/serveur-test.cjs` sert le dépôt tel quel avec 2 substitutions **en mémoire** : l'adresse `https://www.gstatic.com/firebasejs/10.13.2/` de `script.js` → `/__e2e__/firebase/` (fichiers de `node_modules/firebase@10.13.2`, mêmes octets) ; `firebase-config.js` → configuration `demo-trainhub` qui branche Auth et Firestore sur les émulateurs. Refus si la version du SDK diffère |
| Production joignable, base **partagée par 3 applis** | une erreur écrirait chez les trois | **triple barrière** reprise d'HarmoHub : projet `demo-trainhub` ; `globalSetup` qui refuse un projet sans `demo-` ou des émulateurs absents ; fixture `garde` qui interrompt toute requête vers les domaines Firebase de production **et fait échouer le test** |
| Connexion Google par fenêtre | fenêtre Google hors de portée ; son chargeur `apis.google.com` bloqué dans la VM | comptes **fictifs** de l'émulateur Auth : jeton Google non signé (`signInWithCredential`) pour les parcours ; le test de la vraie fenêtre (celle de l'émulateur) tourne **en CI seulement**, sauté dans la VM avec la raison |
| Service worker qui met tout en cache | il garderait la configuration de test et les anciennes versions d'un test à l'autre | `serviceWorkers: 'block'` partout ; un test `robustesse` l'autorise (Chromium) pour vérifier l'enregistrement et le cache hors ligne |
| Son Web Audio ; Firefox sans carte son | lecture jamais démarrée sous Firefox | sortie PulseAudio **factice** (VM et CI), comme HarmoHub ; on vérifie l'état visible (bouton Jouer/Arrêter, temps qui avance), pas le son |
| Micro (accordeur, enregistreur) | pas de micro dans la VM ni en CI | faux micro : Chromium/Edge `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`, Firefox `media.navigator.streams.fake` ; **WebKit : tests micro sautés** (pas de faux micro fiable), en le disant |
| YouTube intégré, `www.youtube.com` bloqué | pas de lecteur dans la VM | faux lecteur (`yt_mock_api.js`) servi à la place de `iframe_api` **partout** (VM et CI testent la même chose) |
| Horloge, calendrier, statistiques, « dernière fois jouée » | rendu dépendant de la date | `page.clock` (date figée) ; journal de séances posé dans `trainhub.log.AAAA-MM` avant le chargement |
| Interface au geste (glisser, poignées, appui long, clic droit) | `getByRole` ne suffit pas toujours | `getByRole` / `getByLabel` / `getByTitle` d'abord ; CSS sinon, signalé dans le rapport. `data-testid` proposés au cas par cas (D4) |
| Verre dépoli, thèmes | captures au pixel fragiles | pas de comparaison de captures ; des mesures (positions, tailles, styles calculés) |

## 3. Inventaire fonctionnel → modules

Priorité : **P1** parcours principal, **P2** important, **P3** secondaire. Statut : ☐ à faire, ◐ en cours, ☑ fait.

| # | Module (`tests/e2e/<module>/`) | Parcours à tester | Prio. | Statut |
|---|---|---|---|---|
| 1 | `demarrage` | l'appli s'ouvre (fenêtre d'accueil, « continuer sans compte »), créer un exercice, lancer et arrêter le métronome, rechargement = tout est resté (`@smoke`) ; garde-fou production (Firestore et Storage) ; les deux modes (sans connexion, connexion Google fictive, vraie fenêtre de l'émulateur en CI) ; hors ligne (SDK refusé : pilule grisée, appli utilisable) | P1 | ☑ 23/11 : 5 fichiers, 13 tests (smoke, garde-fou ×3, deux modes ×3, hors ligne ×4, accueil ×2) ; 59 réussis / 25 sautés voulus sur les 7 projets ; bug D-01 (mineur) |
| 2 | `bibliotheque` | espaces (créer, renommer, supprimer, changer) ; chapitres ; dossiers (créer, renommer, déplacer, fusionner, dupliquer, note du dossier) ; exercices (ajouter en rafale, renommer, dupliquer, copies liées, supprimer → corbeille, favori, « En cours », archiver) ; menu clic droit et « Plus d'actions » ; sélection multiple ; glisser-déposer ; volet latéral (largeur, masquer) ; fil d'Ariane ; tri et filtres ; recherche et recherche rapide (Ctrl+F) ; annuler / rétablir | P1 | ☑ 23/11 : 11 fichiers `tests/e2e/bibliotheque/` (+ aide `aide-bibliotheque.ts`), 93 tests (28 `@critique`, 12 `@ordinateur`, 3 `@mobile`) ; 3 bugs ouverts en `test.fail` (BI-01 focus après Entrée, BI-02 loupe sensible aux accents, BI-03 barre de sélection qui recouvre le bas de la liste) + 1 `test.fixme` WebKit (BI-04 focus de la palette, intermittent). **Non couvert** : archivage d'un CHAPITRE (n'existe pas : « Archivés » = exercices archivés) ; glisser un dossier sur un dossier de la colonne (sans effet, non pris en charge) ; « Transformer en morceau / chapitre de morceaux » (module `morceaux`), « Ajouter à une session… », « Dé… » (modules `session`, `fiche`) ; filtres « Avec PJ / Avec vidéo » avec de vraies pièces jointes (module `fiche`) ; détail de la corbeille, des favoris et des notes de dossier (bancs, § 7) |
| 3 | `fiche` | fiche d'un exercice : notes fixes / mobiles (lignes datées, archives, notes vides masquées), liens (YouTube, web), fichiers joints PDF / MP3, captures (ajout, nom, grand format, flèches), métronome prédéfini, objectif tempo, dé de l'exercice, « Dernière fois jouée », copies liées | P1 | ◐ 24/11 : 11 fichiers `tests/e2e/fiche/` (+ aide `aide-fiche.ts`), 68 tests (27 `@critique`, 1 `@mobile`) ; 431 réussis / 40 ignorés / 0 échoué sur les 7 projets (2 passages identiques) ; 3 bugs ouverts : FI-01 (gênant, copies liées dépliées : note fixe et dé non rafraîchis, `test.fail`), FI-02 (mineur, légende « Dernière fois jouée » non rafraîchie, `test.fail`), FI-03 (mineur, intermittent, date sur une note mobile vide, `test.fixme` Firefox et WebKit). **Non couvert** : fichiers joints et captures sur WebKit sous Linux (ENV-FI-01 : IndexedDB refuse les Blob ; 36 ignorés, à rejouer sur macOS / iPhone) ; bouton « Coller », dépôt par glisser-déposer, ordre des captures au glisser (banc `images`) ; lecture audio et « Modifier le son » (`audio`), lecteur YouTube (`video`), envoi Firestore (`synchro`), tirage sans remise (`outils`) |
| 4 | `session` | session guidée : créer, choisir les exercices (onglets, rafale, rond de rang, « Ma session »), durées, réordonner, note de session, lancer ; déroulé (chrono, Précédent / Suivant, Pause, −1 / +1 min, cloche, enchaînement auto, deux colonnes), fin et enregistrement ; historique ; calendrier et programmation ; session depuis une séance ; export PDF ; reprise après fermeture brutale | P1 | ◐ 25/11 (lots 1 et 2) : 15 fichiers `tests/e2e/session/` (+ aide `aide-session.ts`), 66 tests (23 `@critique`, 7 `@ordinateur`, 1 `@mobile`) ; 443 attendus / 0 échoué / 0 ignoré sur les 7 projets (2 passages identiques) ; 1 bug ouvert : SE-01 (mineur, compteur de l'onglet « À venir » non rafraîchi, `test.fail`). **Non couvert** : onglet « Éphémères » (création d'une session éphémère introuvable en boîte noire) ; glisser une session sur un onglet, ordre manuel de la liste ; déplacement et métronome de la fenêtre flottante ; liens et pièces jointes de toute la session ; statistiques (`statistiques`), sons (`metronome`), YouTube (`video`) |
| 5 | `libre` | entraînement libre : chrono qui suit l'exercice affiché, changement d'exercice, fin et enregistrement de la séance (journal), message « séances non enregistrées », tempo noté | P1 | ☑ 25/11 : 8 fichiers `tests/e2e/libre/` (+ aide `aide-libre.ts`), 52 tests (12 `@critique`, 3 `@ordinateur`, 3 `@mobile`) ; 343 attendus (336 réussis + 7 échecs voulus de LI-01) / 0 échoué / 0 ignoré sur les 7 projets (2 passages identiques) ; 1 bug ouvert : LI-01 (mineur, tempo hors limites 500 gardé affiché puis perdu en silence, `test.fail`). **Non couvert** : pré-remplissage automatique du « Tempo atteint » par le métronome (dépend du temps RÉEL de l'audio, ≈ 25 s jouées : à voir avec le module `metronome`) ; séance de plus d'une heure (format h:mm:ss : l'horloge simulée la rend trop lente) ; son, métronome et journal du son (`metronome`) ; statistiques de la séance (`statistiques`) ; synchro du journal vers Firestore (`synchro`) ; à arbitrer : deux séances libres le même jour sont CUMULÉES dans une seule entrée du journal (testé comme comportement observé) |
| 6 | `metronome` | fenêtre et volet épinglé, Jouer / Arrêter, tempo (pas, saisie, tap), mesure et accents, préréglages, appliquer pendant la lecture, journal du son et « Tester le son » | P1 | ☑ 26/11 : 9 fichiers `tests/e2e/metronome/` (+ aide `aide-metronome.ts`), 73 tests (18 `@critique`, 6 `@ordinateur`, 4 `@mobile`) ; 474 réussis (dont 7 échecs voulus de ME-01) / 5 ignorés voulus / 0 échoué sur les 7 projets (2 passages identiques) ; 3 bugs ouverts : ME-01 (mineur, épingler en pleine lecture remet le chrono à zéro, `test.fail`), ME-02 (mineur, intermittent ≈ 60 % sur Chromium et Edge de bureau, Échap pendant la saisie du tempo de la fenêtre flottante valide la valeur, `test.fixme` ciblé), ME-03 (mineur, intermittent, rechargement WebKit qui ne rend pas la main après « Son de secours », `test.fixme` WebKit hors CI, avis : environnement). **Non couvert** : le SON lui-même (aucune mesure du signal : bancs `son`, `eph`, `preset` ; B-01 non re-testé) ; avancée réelle du tempo progressif dans le temps (+1 BPM / N s, seuil, paliers) et mode « entraînement » ; pré-remplissage de « Tempo atteint » en séance libre, « Suivant » d'une session qui applique le réglage de l'exercice (module `session`), fenêtre « Réglage pour « X » » (module `fiche`) ; déplacement et redimensionnement de la fenêtre / du volet |
| 7 | `synchro` | connexion par l'émulateur, envoi de l'état, relecture sur un 2ᵉ appareil, conflit de première synchro (« garder les données en ligne »), journal mensuel fusionné, captures et fichiers dans Firestore, déconnexion, réseau coupé puis repris, règles de sécurité (un inconnu reçoit 403), vraie fenêtre de connexion (CI) | P1 | ☑ 26/11 : 8 fichiers `tests/e2e/synchro/` (+ aide `aide-synchro.ts`, qui porte la fixture `ouvrirAppareil` = second contexte avec le même garde-fou anti-production), 55 tests (38 `@critique`, 1 `@ordinateur`, 1 `@mobile`) ; 348 attendus (316 réussis + 32 échecs voulus de 4 bugs) / 30 ignorés voulus / 0 échoué sur les 7 projets (2 passages identiques) ; 4 bugs ouverts : SY-01 (mineur, « les 1 exercice » dans la 2ᵉ fenêtre du conflit, `test.fail`), SY-02 (gênant, le journal fusionné par un 2ᵉ appareil n'arrive pas sur le 1ᵉʳ, ni en direct ni après rechargement, `test.fail` ×2), SY-03 (mineur, info-bulle « stocké seulement sur cet appareil » sur un fichier du compte, `test.fail`), SY-04 (gênant, un envoi en attente plus ancien écrase le cloud au retour du réseau : appareils divergents, `test.fail`). **Non couvert** : vraie fenêtre Google (CI seulement, `demarrage/deux-modes`) ; ajout de capture / fichier sur WebKit sous Linux (ENV-FI-01 : 30 ignorés, à rejouer sur macOS / iPhone ; leur lecture depuis le cloud est testée partout) ; séance libre ou guidée terminée en direct puis synchronisée (seule la saisie « Séance passée » l'est) ; plafond de stockage et avertissements, document principal proche de 1 Mio, vidage de la corbeille et morceaux de fichiers ; coupure PENDANT l'envoi d'un fichier de plusieurs morceaux, connexion lancée hors réseau, jeton expiré, fermeture de l'onglet pendant l'envoi (`robustesse`) ; à arbitrer : un autre compte sur le même appareil reçoit la bibliothèque de l'appareil (testé comme comportement observé) |
| 8 | `morceaux` | chapitre de morceaux : ajouter un morceau (sa fiche s'ouvre), artiste / styles / techniques / travail, dossiers calculés, transformer un chapitre, Ménage (variantes d'artistes, doublons en lecture seule), morceau → exercice | P2 | ☑ 26/11 : 14 fichiers `tests/e2e/morceaux/` (+ aide `aide-morceaux.ts`), 142 tests (32 `@critique`, 12 `@ordinateur`, 6 `@mobile`) ; 940 exécutions sur les 7 projets : 919 réussies + 21 échecs voulus (3 tests × 7 projets : MZ-01 ×2, MZ-02 ×1) / 0 ignorée / 0 échoué (2 passages complets identiques, ≈ 16 min chacun) ; 2 bugs ouverts, tous deux mineurs : MZ-01 (« exercice » au lieu de « morceau » dans la boîte « Renommer… » et dans le nom déjà pris de l'en-tête de la fiche, `test.fail` ×2), MZ-02 (fautes d'accord : « Renommer le technique », « Supprimer ce technique… », « Supprimer ce état… », `test.fail`). **Couvert** : ajout (deux champs, « Artiste - Titre » réparti, artiste gardé en rafale, graphie d'un artiste connu, doublon, depuis un dossier calculé) ; fiche (artiste, titre, en-tête, menus Style / Technique / Travail, « ＋ Nouveau… ») ; les cinq rangements et leurs dossiers calculés (bandeaux d'artiste repliables, colonne latérale, vides, archivés) ; tri ; gérer les valeurs (renommer, fusionner, monter / descendre, supprimer + Annuler, artiste, « En cours » renommé) ; menu d'un morceau (favori, « En cours », archiver, supprimer, renommer, déplacer) ; classement groupé ; recherche (loupe, palette) ; transformer un chapitre (confirmation, fenêtre à deux niveaux, doublons fusionnés, sessions et alias, sauvegarde de secours, « Revenir… ») et un exercice en morceau ; Ménage ; morceau → exercice (liens copiés, parenté, dernier dossier) ; sessions (onglet « En cours », renommage, archivé) ; remise en forme de données importées ; téléphone. **Non couvert** : glisser-déposer d'un morceau (non pris en charge : pas de poignée) ; « Dernière fois jouée » / statistiques d'un morceau et alias de statistiques après fusion en dehors de l'état enregistré (module `statistiques`) ; synchro d'un chapitre de morceaux vers Firestore (module `synchro`, l'état voyage tel quel) ; saisie d'un artiste au clavier avec la liste de complétion native du navigateur (seule la liste `<datalist>` est vérifiée) ; fichiers joints et captures d'un morceau (module `fiche`) ; détails de règles de variantes d'artistes (banc `menage`) |
| 9 | `statistiques` | onglets Aperçu, Temps, Répartition, Exercices (vues « Tempo progressif » / « Durées », tris, « À surveiller »), graphique de tempo, retrait d'un tempo (clic droit, Annuler) | P2 | ☑ 27/11 : 14 fichiers `tests/e2e/statistiques/` (+ aide `aide-statistiques.ts`), 193 tests (64 `@critique`, 3 `@ordinateur`, 10 `@mobile`) ; 1 295 exécutions sur les 7 projets : 1 263 réussies + 32 échecs voulus (ST-01 à ST-06) / 0 ignorée / 0 échoué (2 passages complets identiques, ≈ 16 min chacun) ; 6 bugs ouverts, tous en `test.fail` : ST-03 (gênant, le graphique du temps s'ouvre calé sur les plus anciennes dates, flèches éteintes), ST-01 (mineur, « Comparé à aux 3 jours d'avant »), ST-02 (mineur, octobre compte 32 jours à cause du changement d'heure), ST-04 (mineur, « il y a N j » compte des blocs de 24 h : « aujourd'hui » pour une séance d'hier soir), ST-05 (mineur, zone d'appui long d'un point de tempo ≈ 18 px au téléphone), ST-06 (mineur, à confirmer, WebKit bureau et iPad : flèche › allumée à 1 px du bout). **Couvert** : ouverture et fermeture, onglets et leur ordre, états vides ; chiffres clés de chaque période (11 périodes), comparaisons, jour précis, début des statistiques ; graphique (jour, semaine, mois, défilement, détail d'une barre) ; périodes courtes ; carte de régularité, réel contre prévu ; camemberts, plus travaillés, favoris, sous-utilisés, réglage « exercice déplacé » ; Exercices (deux vues, filtres, tris, 7 alertes, bulle des alertes vues) ; courbe de tempo et retrait d'un point, courbe de durée ; « Séances à attribuer » (déplacé, recréé, supprimé, réponses groupées) ; noms à jour, menu d'un exercice ; séances libre, guidée, passée et supprimée ; téléphone. **N'existent pas dans l'appli (donc non testés)** : série de jours d'affilée, objectif de temps, export. **Non couvert** : cases du calendrier de l'Historique (module `session`) ; synchro des réglages de statistiques vers Firestore (module `synchro`, l'état voyage tel quel) ; calcul des chiffres sur des fuseaux sans heure d'été (tous les tests : Europe/Paris) ; plusieurs milliers de séances (`robustesse`) ; vrai doigt (appui long simulé par événements tactiles, comme les autres modules) |
| 10 | `outils` | gammes et arpèges, clavier, harmonie (degrés, progressions, lecteur de boucles), aides (cercle des quintes), dé de gamme et dé d'harmonie (tirage sans remise, réglages, préréglages) | P2 | ☑ 09/12 : 11 fichiers `tests/e2e/outils/` (+ aide `aide-outils.ts`, avec un oracle de théorie musicale indépendant de l'appli), 152 tests (74 `@critique` sur ordinateur, 4 `@ordinateur`, 10 `@mobile`, 1 `@a11y`) ; 1 006 exécutions sur les 7 projets : 1 006 réussies (dont les 7 échecs voulus d'OU-01) / 0 ignorée / 0 échoué (passage 2 propre ; passage 1 : 1 échec intermittent Chromium sur « Annuler » de la création d'une progression, test durci) ; 1 bug ouvert : OU-01 (mineur, à arbitrer : la liste des degrés est une `listbox` mais ← → ne changent pas de degré, `test.fail`). **Couvert** : ouvrir / fermer / déplacer les fenêtres (voile, Échap, téléphone), réglages gardés par appareil ; les 61 gammes et arpèges dans 12 tonalités (notes, orthographe, genre) ; manche basse / basse 5 cordes / guitare et clavier de piano comparés à un calcul (cases, tonique, étiquettes, 12 / 24 cases, taille) ; cercle des quintes (angles, relatives, armures) ; Harmonie : accords de 21 gammes en triades / tétrades / extensions (symboles, numéraux, notes, modes), manche et piano par accord, instrument par espace ; fenêtre « Affichage » (repères, approches, étiquettes, CAGED, chiffrage, fonctions, harmonie avancée, extensions) ; bibliothèque de progressions (4 niveaux, transposition), création / copie / modification / suppression de ses grilles ; lecteur (Lecture / Arrêter, décompte, boucle / une fois, tempo, portion, réglages) ; dés de gammes et d'harmonie (sans remise par dimension, réglages, niveaux, préréglages, historique, « Voir dans Harmonie » / « Revenir ») ; téléphone. **Non couvert** : accordeur (module `audio`) ; le SON du lecteur ; « Affecter à des exercices… », renommer / déplacer / supprimer un préréglage, « Copier » le tirage ; sous-réglages du dé d'harmonie (progressions, consignes, aide, autres instruments) ; portion par glisser / Maj + clic ; taille et poignées des fenêtres |
| 11 | `audio` | lecteur audio (liste, vitesse, boucle, barre épinglée), « Modifier le son » (couper, aimanter, clavier), enregistreur rapide (faux micro, rangement dans un exercice), accordeur (faux micro) | P2 | ☐ |
| 12 | `video` | lecteurs YouTube sous la session (faux lecteur), plein écran, clavier de la vidéo, ouverture de plusieurs liens | P2 | ☐ |
| 13 | `donnees` | export / import JSON, sauvegardes de secours (panneau, restaurer), corbeille (restaurer, vider, vider les plus anciens, rappel au-delà de 20), export / réimport des captures | P2 | ☐ |
| 14 | `parametres` | thème (sombre / clair / auto), verre dépoli, halo, préférences, raccourcis et astuces, persistance après rechargement | P3 | ☐ |
| 15 | `mobile` | barre des chapitres, menu « ⋯ » (annuler, rétablir, corbeille), « Outils de musique », volet, appui long = menu, session et métronome au téléphone, messages lisibles | P1 (projets mobiles) | ☑ 26/11 : 9 fichiers `tests/e2e/mobile/` (+ aide `aide-mobile.ts`), 74 tests (23 `@critique`, 72 `@mobile`, 2 `@ordinateur` : les seuils de mise en page, seuls tests du module qui tournent sur chromium, firefox, webkit, edge et tablette) ; 154 exécutions sur les 7 projets : 134 réussies + 13 échecs voulus (MO-01 à MO-07) + 7 ignorées voulues / 0 échoué (2 passages identiques, ≈ 2 min chacun) ; 8 bugs ouverts : MO-01 (mineur, barre des chapitres coupée sous la barre du haut après un défilement), MO-02 (mineur, nom de chapitre long qui déborde de sa pastille), MO-03 (mineur, WebKit, espace au nom long : page plus large que l'écran), MO-04 (mineur, cibles tactiles < 24 px : étoiles, commentaire, retrait, « ＋ Note »), MO-05 (gênant, métronome épinglé couché : Jouer à 18 px), MO-06 (gênant, la barre de sélection recouvre le lecteur audio flottant), MO-07 (gênant, le lecteur audio recouvre le bas des menus d'appui long), MO-08 (gênant, intermittent ≈ 3 %, un balayage qui part d'une ligne intervertit deux exercices, `test.fixme`). **À savoir** : les seuils réels de mise en page sont 760 px (barre du haut « téléphone » → « ordinateur ») et 880 px (barre des chapitres → colonne latérale), pas 700 px ; un téléphone couché (734 ou 863 px) tombe entre les deux. **Non couvert / limites** : clavier virtuel SIMULÉ par une fenêtre plus basse (modèle Android ; sous iOS le clavier recouvre la page sans la redimensionner : à vérifier sur iPhone) ; sous WebKit-Linux : pas de vrai geste tactile (ENV-MO-02 : balayage et annulation de l'appui long ignorés sur iPhone), pas de zone sûre émulée (ENV-MO-03 : 3 tests d'encoche ignorés), et un `tap()` ne produit pas de `click` sur une pastille de chapitre / ligne d'exercice (ENV-MO-01 : le test utilise `click()` sur WebKit) ; liste déroulante au texte coupé en haut sur WebKit-Linux (rendu à confirmer sur iPhone) ; fenêtre « Données en ligne trouvées » et déroulé de session au téléphone (modules `synchro`, `session`) ; pincement / zoom (désactivé par la page : `maximum-scale=1`) ; vrai clavier iOS, vraie encoche, vrai appui long iOS |
| 16 | `robustesse` | états vides, très gros contenu, stockage plein ou refusé, deux onglets, service worker (enregistré, hors ligne après une visite — Chromium), garde-fou de fermeture pendant une synchro | P3 | ☐ |

Tags : `@smoke`, `@critique` (parcours P1), `@<module>`, plus `@ordinateur` / `@mobile` (filtre par appareil), `@micro` (faux micro : pas sur WebKit).
Ordre de la phase 5 : `bibliotheque`, `fiche`, `session`, `libre`, `metronome`, `synchro`, `mobile` (fait), puis P2 dans l'ordre du tableau (`morceaux` et `statistiques` faits le 26/11, `outils` le 09/12, prochain : `audio`), puis P3.

## 4. Matrice navigateurs / appareils

| Projet | Profil Playwright | Tests | Dans la VM | En CI |
|---|---|---|---|---|
| `chromium` | Desktop Chrome 1440 × 900 | `@ordinateur` | ✔ | ✔ |
| `firefox` | Desktop Firefox 1440 × 900 | `@ordinateur` | ≈ (téléchargement autorisé) | ✔ |
| `webkit` | Desktop Safari 1440 × 900 | `@ordinateur` | ≈ (idem) | ✔ (+ macOS à la demande) |
| `edge` | Desktop Edge (`msedge`) | `@ordinateur` | ≈ (`packages.microsoft.com` ouvert) | ✔ |
| `mobile-android` | Pixel 7 (Chromium, tactile) | `@mobile` | ✔ | ✔ |
| `mobile-iphone` | iPhone 15 (WebKit, tactile) | `@mobile` | ≈ | ✔ |
| `tablette` | iPad Pro 11 paysage (WebKit, tactile, 1 194 px) | `@ordinateur` | ≈ | ✔ |

Façon de travailler : on écrit sur `chromium`, puis on passe le module sur les 7 projets dans la VM avant de le déclarer fini ; la matrice complète tourne en CI.

## 5. Modifications de l'appli (pour la rendre testable)

1. **Aucune n'est indispensable** : le serveur de test fait les substitutions en mémoire (§ 2). `script.js`, `index.html`, `sw.js`, `firebase-config.js`,
   `compte-cloud.js` ne sont pas touchés.
2. *Facultatif, au cas par cas et avec ton accord* : des `data-testid` sur des éléments sans rôle ni étiquette (poignées de largeur, ronds de rang
   du choix, cases du calendrier…). Invisibles, sans effet sur le comportement. Je les propose au moment du module concerné.

## 6. Règles Firestore

Fournies par l'utilisateur (identiques pour les trois applis), copiées dans `firestore.rules` pour l'**émulateur seulement**, jamais déployées :
seul un utilisateur connecté lit et écrit `users/{son uid}/apps/{appId}`. Les 4 familles de documents de TrainHub sont sous ce chemin : les règles les couvrent.

## 7. Ce que couvrent DÉJÀ les bancs (ne pas écrire en double)

34 bancs + `compte_cloud_test` (Chromium, ordinateur et téléphone selon le banc), écrits au fil des versions ; ils tiennent surtout les **détails fins**
(mesures au pixel, cas limites). Les tests e2e visent les **parcours**, sur **tous les navigateurs**, et la **vraie synchro** contre l'émulateur.

| Module | Bancs | Ce qu'ils tiennent déjà |
|---|---|---|
| `bibliotheque` | `volet`, `favoris`, `corbeille`, `notedossier`, `messages` | volet, favoris, corbeille, notes de dossier, messages |
| `fiche` | `note`, `notes_vides`, `images`, `barre_outils`, `ligne_de`, `derniere_ligne`, `tempo`, `preset` | notes, captures, barre d'outils, dé, objectif tempo, préréglages |
| `session` | `session_ui`, `sessions_ecrans`, `choix`, `rafale`, `programmation`, `note_session`, `rideau`, `point` | écrans de session, choix et rafale, programmation, notes |
| `libre` / `metronome` | `son`, `eph`, `bouton_lecture`, `preset` | métronome, journal du son, bouton Jouer |
| `morceaux` | `morceaux`, `morceau_ajout`, `menage` | morceaux, ajout, ménage |
| `statistiques` | `stats_exercices`, `point` | statistiques par exercice |
| `outils` | `de` | dés |
| `audio` | `lecteur`, `audio_rate`, `audio_edit` | lecteur, vitesse, éditeur de son |
| `video` | `video` | lecteurs YouTube (faux lecteur) |
| `synchro` | `compte` (faux SDK), `compte_cloud_test` | pilule, menu, fenêtre de connexion — **pas** le vrai SDK ni les règles |

Les bancs restent **tels quels**, dans un workflow à part (à la demande + chaque dimanche).

## 8. Décisions (validées par l'utilisateur le 23/11, avec les précisions D1 et D8)

- **D1. Branche** (tranché le 23/11) : on pousse sur **les deux branches**, `main` puis `structure-dossiers`, comme le « Cycle de chaque demande » de
  `CLAUDE-TRAINHUB.md` (elles restent identiques). `structure-dossiers` publie le site ; la CI « Tests e2e » se déclenche sur elle (pas sur `main`, pour ne
  pas jouer deux fois le même commit). Pas de pull request.
- **D2. Firebase en test** : serveur de test qui réécrit en mémoire l'adresse du SDK dans `script.js` et remplace `firebase-config.js` (aucune modification de l'appli).
- **D3. Ports** : appli 8937, Firestore 8180, Auth 9199, projet `demo-trainhub` (pour ne pas gêner HarmoHub ni les bancs dans la même VM).
- **D4. `data-testid`** : aucun pour l'instant ; proposés au cas par cas, seulement si un élément n'a ni rôle ni étiquette.
- **D5. Micro** : faux micro sur Chromium, Edge, Firefox ; tests `@micro` sautés sur WebKit (iPhone, iPad, Safari), à vérifier par toi sur l'iPhone.
- **D6. YouTube** : le faux lecteur des bancs, partout.
- **D7. Service worker** : bloqué partout, sauf un test PWA sur Chromium.
- **D8. Autonomie** (tranché le 23/11) : `scripts/setup-tests.sh` + hook `SessionStart` dans `.claude/settings.json`. **Désormais l'utilisateur ouvre
  les sessions TrainHub directement sur ce dépôt** : le hook y prépare tout seul. Consigne de repli dans `CLAUDE-TRAINHUB.md` (session ouverte dans HarmoHub :
  lancer soi-même `bash scripts/setup-tests.sh`).
- **D9. Bancs en CI** : workflow `bancs.yml` (dimanche + à la demande) qui lance `lancer.sh` tel quel et rougit si la sortie contient `FAIL` ou
  « COUVERTURE INCOMPLÈTE » (`lancer.sh` lui-même ne change pas).
- **D10. Fichiers publiés** : `package.json`, `playwright.config.ts`, `scripts/`, `.github/`, `tests/` seront visibles sur GitHub Pages comme le sont déjà
  `tests/` et `README.md` ; ils ne sont ni chargés ni mis en cache par l'appli (le service worker a sa liste fixe) : même affichage, même comportement.
- **D11. Sous-agent** `testeur-e2e` repris d'HarmoHub (`model: sonnet`, `effort: high`), rapports dans `tests/reports/`, bugs dans `tests/reports/bugs.md` (bloquant / gênant / mineur).

Précisions confirmées le 23/11 :
- **Deux modes testés** : sans connexion (données dans le navigateur) et connexion Google **fictive** par l'émulateur Auth (`demarrage/deux-modes.spec.ts`,
  puis le module `synchro`). La vraie fenêtre « Se connecter avec Google » (celle de l'émulateur) a besoin de `apis.google.com`, bloqué dans la VM : **en CI seulement**.
- **Captures et fichiers joints = Firestore**, pas Firebase Storage : documents `users/{uid}/apps/trainhub-img-<id>` (image en base64, ≤ 700 Ko) et
  `users/{uid}/apps/trainhub-file-<cid>-<n>` (fichier découpé) ; `script.js` n'appelle jamais `firebase.storage()` et ne charge pas le SDK Storage.
  L'émulateur Storage est donc inutile. Le garde-fou bloque quand même `firebasestorage.googleapis.com` (test `garde-fou.spec.ts`).

## 9. Ce qui reste à la charge de l'utilisateur
1. Si les règles Firestore changent dans la console, les recopier dans `firestore.rules`.
2. Vérifier sur Safari / iPhone ce que WebKit sous Linux ne prouve pas (liste dans le compte rendu final).
