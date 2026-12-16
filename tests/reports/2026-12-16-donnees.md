# Rapport — module `donnees` — 16/12/2026 (appli v290)

## Résumé
- Testé : **exporter** (JSON daté, journal inclus, images en ZIP ou dossier), **importer** (confirmation, instantané de secours, fichiers refusés, journal fusionné), **sauvegardes de secours** (liste, télécharger, restaurer, limite de 12), **corbeille** (4 types d'éléments, restaurer à sa place, supprimer pour de bon, « vider les plus anciens », limite de 50, rappel au-delà de 20 exercices), **espace de stockage** et **fichiers de l'application**, **réimport des images**, **migrations de format** (anciens états, réglages, sessions, planning, journal, métronome), **sauvegarde automatique et mémoire locale** (écriture immédiate, fermeture de page, mémoire illisible ou refusée, stockage plein).
- Résultat : **175 tests (9 fichiers + `aide-donnees.ts`), 1 218 exécutions sur les 7 projets : 1 164 réussies (dont les échecs voulus de 7 bugs), 54 ignorées voulues, 0 échoué** (deux passages complets identiques en conditions CI, ≈ 20 min chacun).
- 7 bugs ouverts : **DO-07 gênant** (stockage plein : aucun message, données perdues au rechargement), **DO-01 à DO-06 mineurs** (date UTC du nom de fichier, accords « 1 absentes » / « Les 1 élément seront », import `instruments: []`, import d'un élément abîmé sans message, Annuler actif après une restauration). Prochain module : `parametres`.

## Environnement
- Émulateurs `demo-trainhub` et serveur de test lancés par moi, arrêtés à la fin. Aucune requête de production (garde-fou : 0). Aucun fichier de test hors git : les exports sont téléchargés puis relus par le test, les fichiers à importer et les images sont **fabriqués dans le test** (PNG, MP3, JSON, archive ZIP relue octet par octet avec vérification des CRC) ; rien de `tests/playwright/media`.
- État transitoire : les messages (toasts) sont enregistrés dès leur création (`surveillerMessages`) ; le sélecteur de dossier (`showDirectoryPicker`) est remplacé par un faux (absent, abandon, refus, dossier mémoire) ; le plein du disque et IndexedDB indisponible sont simulés dans la page.
- Polices de la CI : aucune assertion de mise en page serrée dans ce module (listes et panneaux) ; le panneau des sauvegardes au téléphone est vérifié par ses bornes dans l'écran.
- Par projet : chromium 174, firefox 174, webkit 174 (dont 18 ignorés), edge 174 ; mobile-android 174, mobile-iphone 174 (18 ignorés), tablette 174 (18 ignorés) ; le `@ordinateur` (clic hors du panneau) et le `@mobile` (panneau des sauvegardes tenant dans l'écran) ne tournent que sur leur mise en page.

## Ce que l'exploration a appris (comportements à connaître)
- **N'existent pas dans l'appli** (donc non testés) : une « réinitialisation » (tout effacer) ; une sauvegarde automatique à intervalle (les instantanés de secours ne sont pris qu'AVANT un remplacement : import, restauration, transformation d'un chapitre en morceaux, ou ce que fait la synchro — éprouvée dans `synchro`) ; une copie des données quand deux onglets sont ouverts (le dernier qui écrit gagne, pas d'écoute de `storage`).
- L'export est l'état + le journal des séances (`settings.sessionLog`) ; à l'import, le journal du fichier est **ajouté** à celui de l'appareil (par mois, sans doublon, sans ressusciter une séance supprimée) et non remplacé ; les instantanés de secours ne contiennent PAS le journal (restaurer ne touche donc pas aux séances).
- Un clic sur « Importer » ne ferme pas les Paramètres ; l'historique Annuler / Rétablir repart de zéro après un import (il le devrait aussi après une restauration : DO-05).
- Une mémoire principale illisible (texte qui n'est pas du JSON, `instruments` absent) ramène aux trois espaces d'origine ; la première modification l'écrase sans en garder de copie (pas de bug annoncé : cas très rare, noté ici). Un lot de journal (`trainhub.log.AAAA-MM`) qui n'est pas du JSON interrompt le chargement des lots suivants dans l'ordre des clés du navigateur (non testé : dépend du moteur, très improbable).
- L'état est normalisé à chaque ouverture ET à chaque import : champs absents complétés, valeurs invalides remplacées, anciens formats convertis (dossier → onglet de session, accents du métronome → motif, `sessionLog` des réglages → lots mensuels…). Le tempo progressif monte TOUJOURS de 1 BPM (l'ancien « pas » et l'arrêt au seuil sont effacés) et le mode « Entraînement » du métronome est coupé à chaque ouverture.
- Nom de fichier d'export des images : « Espace - Titre - n.ext » ; le titre est nettoyé et coupé à 60 caractères (il peut rester un espace avant « - n » quand la coupe tombe sur un espace : cosmétique, non signalé) ; une 2ᵉ image de même nom reçoit « (2) ».
- La corbeille garde 50 éléments : le 51ᵉ efface le plus ancien POUR DE BON, avec le contenu de ses fichiers.

## Tests ignorés (limite d'environnement)
- **ENV-FI-01** (54 exécutions : `webkit`, `tablette`, `mobile-iphone`, 18 chacun) : le WebKit de Playwright pour Linux refuse de ranger un Blob dans IndexedDB (voir `fiche`). Sont ignorés les tests qui doivent faire LIRE ou RANGER une image ou un fichier réel : export des images (ZIP, dossier, noms), réimport des images (ajout, restauration, boucle complète), ajout d'un fichier joint, demande de stockage durable. Les tests qui n'ont besoin que de la boîte (« Images à rattacher », « Rien à exporter », annuler, abandonner le sélecteur) et ceux qui posent des octets bruts (suppression définitive, vidage, libération de place) **tournent** sur WebKit.

## À vérifier sur Safari / iPhone
1. Le téléchargement de l'export JSON et de l'archive ZIP (Safari ouvre parfois le fichier dans un onglet au lieu de l'enregistrer ; sur iPhone, passage par la feuille de partage) et le choix du fichier d'import dans l'application Fichiers.
2. Le rangement et la relecture des images, fichiers et sons dans IndexedDB (ENV-FI-01) : ajout d'une capture, export « Avec les images », réimport « Réimporter des images… ».
3. Le quota de `localStorage` (≈ 5 Mo sur Safari / iPhone, contre 10 Mo sur Chromium) avec 12 sauvegardes de secours de la taille de VOS données : voir DO-07 ; mesurer la taille de `trainhub.v1` et de `trainhub.backups.v1`.
4. « Sur cet appareil (ce navigateur) » (estimation `navigator.storage.estimate`) et la demande de stockage durable (`navigator.storage.persist`) : leurs réponses dépendent du navigateur.
5. Le comportement avec « Bloquer tous les cookies » (mémoire locale refusée) : l'appli s'ouvre sur les espaces d'origine (testé en simulation), mais rien n'est gardé et rien ne le dit (DO-07).

## Vérifications de fin
- Module `donnees` : Chromium 174 réussis ; 7 projets en conditions CI (`CI=true`, 2 workers, 0 reprise) : passes A et B identiques (1 164 réussis / 54 ignorés / 0 échoué) ; la 1ʳᵉ passe avait montré 11 échecs de test (libellés lus pendant le redessin du panneau, Annuler au téléphone, clic hors du panneau plein écran, images de WebKit-Linux), corrigés.
- Les 10 tests `test.fail` ont été rejoués SANS leur `test.fail` : ils échouent bien tous pour la raison annoncée.
- `test:e2e:envoi` : Chromium 1 228 réussies / 2 ignorées / 0 échoué ; autres projets (`@smoke|@critique`) 2 650 réussies / 138 ignorées / 1 échec intermittent hors module `outils/progressions.spec.ts:130` Firefox (progression « Cmaj7 Fmaj7 G7 Cmaj7 » : un accord manquant ; 3/3 verts en rejeu seul ; module non touché).
- Bancs historiques et `compte_cloud_test` non rejoués : seul `tests/e2e` a été touché.
- Aucune requête de production ; aucun fichier de l'appli, `compte-cloud.js`, `docs/fichiers-partages.md`, `tests/compte_cloud_test.js`, `tests/_harness.js` touché ; ni commit ni push.

## Bugs (détail dans `tests/reports/bugs.md`)
- **DO-07 (gênant)** — Quand le navigateur refuse d'écrire la mémoire principale (stockage plein, navigation privée), `saveLocal()` n'écrit que dans la console : aucun message ; les modifications suivantes sont perdues au rechargement. Étapes : 1. remplir ou bloquer `localStorage` ; 2. renommer un exercice ; 3. recharger. Attendu : un avertissement visible. Observé : rien. Tous navigateurs. Test : `memoire-locale.spec.ts` (`test.fail`). Avis : bug de l'appli (les fichiers et images, eux, préviennent).
- **DO-01 (mineur)** — Le nom `trainhub-sauvegarde-AAAA-MM-JJ.json` (et le ZIP d'images) utilise la date UTC : à 00 h 30 à Paris, la veille. Test : `export.spec.ts` (`test.fail`, horloge simulée).
- **DO-02 (mineur)** — « (1/2, 1 absentes de cet appareil) » après l'export des images. Test : `export.spec.ts` (`test.fail`).
- **DO-03 (mineur)** — Un fichier `{"instruments": []}` est accepté : plus aucun espace, erreur à chaque démarrage. Test : `import.spec.ts` (`test.fail`).
- **DO-04 (mineur)** — Fichier dont un espace ou un chapitre est `null` ou un nombre : « Importer » ne fait rien et ne dit rien (instantané inutile gardé). Tests : `import.spec.ts` (3 cas, `test.fail`).
- **DO-05 (mineur)** — Après « Restaurer » une sauvegarde de secours, Annuler reste actif et ne ramène à rien (après un import il est grisé). Test : `secours.spec.ts` (`test.fail`).
- **DO-06 (mineur)** — « Les 1 élément seront supprimés » (Vider la corbeille) et « 1 élément … ne pourront plus être récupérés » (Vider les plus anciens). Tests : `corbeille.spec.ts` (2, `test.fail`).

## Tests ajoutés
- `tests/e2e/donnees/aide-donnees.ts` (aides : états de départ, corbeille, secours, journal, IndexedDB à la main, téléchargements, lecteur ZIP, faux sélecteur de dossier, messages enregistrés).
- `export.spec.ts` 19 (6 `@critique`) · `import.spec.ts` 28 (7) · `secours.spec.ts` 13 (3, dont 1 `@ordinateur` et 1 `@mobile`) · `corbeille.spec.ts` 31 (13) · `stockage.spec.ts` 15 (7) · `migrations.spec.ts` 34 (6) · `memoire-locale.spec.ts` 14 (4) · `images-reimport.spec.ts` 14 (6) · `erreurs-stockage.spec.ts` 7 sur les 4 variantes du refus (2 modes × 3 tests + 1 stockage durable ; 1 `@critique` par mode).
- Sélecteurs CSS utilisés faute de mieux (aucun `data-testid` n'a été ajouté) : `.settings-action` (lignes de Paramètres › Données), `.settings-storage*` (carte de stockage), `.gs-files-*` (liste des fichiers ; les boutons ⇩ et ✕ se retrouvent par leur `title`), `.backups-panel` / `.backups-row`, `.trash-panel`, `.reimport-box` (« Images à rattacher »), `.app-dialog`, `.toast`.
