# Rapport — module `robustesse` (16ᵉ et dernier) + audit de l'heure — 17/12/2026 (appli v290)

## Résumé
- Testé : états vides, très gros contenu (3 850 exercices ≈ 0,93 Mo, 3 000 séances ≈ 2 Mo, local et cloud), deux onglets, service worker (Chromium), garde-fou de fermeture, coupures pendant l'envoi d'un fichier de plusieurs morceaux, connexion hors réseau, jeton expiré, fermeture de l'onglet en plein envoi.
- Résultat : **37 tests (7 fichiers + `aide-robustesse.ts`), 259 exécutions sur les 7 projets : 223 réussies (dont les échecs voulus de 2 bugs), 36 ignorées voulues, 0 échoué** (deux passages CI identiques : `CI=true`, 2 workers, 0 reprise).
- 2 bugs gênants ouverts : **RO-01** (document > 1 Mio : synchro bloquée sans explication), **RO-02** (deux onglets sans compte : le second efface l'ajout du premier). **Audit de l'heure : toute la suite Chromium (1 422 tests) passe à 23:01 UTC (Paris = lendemain) ET au 31/12 à 23:01 UTC (Paris = 1ᵉʳ janvier) : 0 échec, aucun fichier à corriger.** Phase 5 terminée (16 modules sur 16).

## Environnement
- Émulateurs `demo-trainhub` et serveur de test lancés par moi, arrêtés à la fin. Aucune requête de production (garde-fou : 0). Aucun changement de l'appli (v290), ni de `compte-cloud.js`, `docs/fichiers-partages.md`, `tests/compte_cloud_test.js`, `tests/_harness.js`. Pas de commit ni de push. Moteur de synchro : boîte noire seulement (coupures par `context.setOffline` et `route`, jamais de modification).
- Aucun fichier hors git ; les fichiers joints (PDF de 2 Mo, au contenu reconnaissable octet par octet) sont fabriqués dans les tests.
- Horloge de la page figée (26/11/2026 10:00 Paris) dans les fichiers qui affichent des dates (`etats-vides`, `gros-contenu`, `gros-cloud`) ; les autres n'utilisent aucune date. `Date.now()` ne sert qu'à rendre uniques les adresses des comptes fictifs.
- Conseil pour la suite des émulateurs : lancés à la main avec `emulators:start`, l'émulateur Firestore (journal `FINE`) a grossi jusqu'à 4 Go et ralenti (requêtes de 3 s) après plusieurs milliers d'écritures de 1 Mo ; `firebase emulators:exec` (un émulateur neuf par commande) n'a pas ce défaut.

## Couverture (par fichier de `tests/e2e/robustesse/`)
- `etats-vides.spec.ts` (7) : chapitre sans exercice ni dossier, dossier vide, espace sans chapitre (« Crée ton premier chapitre ci-dessus. »), Favoris et Archivés vides, recherche dans une bibliothèque vide, Session guidée sans session / Historique vide / session neuve sans exercice, « Libre » sans exercice. Aucune exception de page ; on ajoute à chaque fois la première chose.
- `gros-contenu.spec.ts` (7) : ouverture avec 3 850 exercices (5 chapitres × 11 dossiers × 70), contenu d'un chapitre et d'un dossier, recherche (accents, casse, chemin, aucun résultat), ajouter / renommer / recharger, 3 000 séances (statistiques : « Sessions » = 3 000, « Temps total » recalculé, les quatre onglets), Historique à chaque échelle, choix d'exercices d'une session (« Exercices (3850) »), export JSON puis import dans une appli vide.
- `gros-cloud.spec.ts` (5) : 0,93 Mo + 3 000 séances envoyés (1 document principal + 11 mois) et reçus par un second appareil ; une modification ne réécrit que le document principal ; > 1 Mio : pastille « erreur », rien de partiel dans le cloud, données intactes, avertissement de fermeture ; RO-01 ; retour sous la limite (import d'une petite sauvegarde : la synchro repart).
- `deux-onglets.spec.ts` (3) : connecté, les deux sens + cloud identique ; sans compte, onglet ouvert après coup ; RO-02.
- `service-worker.spec.ts` (5, Chromium seulement) : enregistrement et caches (appli + 17 notes de piano), fichiers servis par le service worker, rouverture HORS LIGNE avec les données, bannière de nouvelle version (Plus tard / Recharger), nettoyage des anciens caches.
- `fermeture.spec.ts` (4) : pas d'avertissement sans compte / « Synchronisé » ; boîte « Quitter le site ? » en `pending`, `syncing` et `error` (vraie boîte du navigateur : refusée, l'onglet reste ; acceptée, il se ferme) ; la modification est reprise et envoyée à la prochaine ouverture.
- `coupures.spec.ts` (6) : coupure en plein envoi d'un fichier de 3 morceaux (des morceaux dans le cloud, fiche jamais « cloud » ; au retour, 3 morceaux identiques ; un second appareil l'ouvre octet pour octet), onglet fermé en plein envoi (reprise à la rouverture), connexion lancée hors réseau (`auth/network-request-failed`, appli intacte, puis connexion et envoi), connexion avec Firestore injoignable, jeton périmé renouvelé, jeton périmé et renouvellement refusé (repasse « non connecté », données gardées, envoyées au nouveau compte).
- Tags : `@robustesse` partout, `@critique` sur 29 tests, `@synchro` sur `gros-cloud`. Aucun `@mobile` / `@ordinateur` : tout tourne aussi au téléphone.

## Ce que l'exploration a appris (comportements à connaître)
- Document principal Firestore : limite 1 Mio. Mesuré : 0,93 Mo de JSON passe, 1,05 Mo ne passe plus. Le journal est découpé par mois : 3 000 séances (≈ 2 Mo) passent sans souci. La pastille est « Synchronisé » dès que le document principal est parti ; les mois du journal arrivent un peu après.
- Fichier de 2 Mo : l'appli envoie les morceaux 2 puis 0 et 1 (deux requêtes), la fiche n'est marquée « cloud » qu'à la fin ; un envoi interrompu reprend tout seul (au retour du réseau, ou à la rouverture de l'onglet).
- Connecté : l'état le plus récent gagne ; des modifications SIMULTANÉES dans deux onglets (avant tout envoi) laissent un seul gagnant, parfois avec des affichages divergents (même famille que SY-04) : non testé, trop instable.
- Le garde-fou de fermeture est celui du navigateur (`beforeunload`), actif en `pending`, `syncing`, `error` ; Chromium ne montre la boîte qu'après un geste de l'utilisateur dans la page.
- Jeton périmé + compte supprimé : l'appli repasse « non connectée » sans message (le bouton « Se connecter » revient, la pastille disparaît).
- Un nouveau service worker prévient par une bannière et ne recharge jamais d'autorité ; l'appli n'a PAS de réaction aux changements de la mémoire locale faits par un autre onglet (voir RO-02).
- WebKit signale comme erreur de page les échecs réseau du SDK Firestore (« … due to access control checks ») quand le test coupe volontairement le réseau : ignorés explicitement dans les deux tests concernés (`ECHEC_RESEAU_WEBKIT`).

## Problèmes
### RO-01 — document principal > 1 Mio : synchro bloquée sans explication (gênant)
- **Étapes** : 1. Bibliothèque de ≈ 3 850 exercices avec notes (JSON ≈ 1,05 Mo ou plus). 2. Se connecter (compte fictif).
- **Attendu** : un message qui dit que les données sont trop volumineuses pour le cloud, et quoi faire. **Observé** : pastille « erreur », info-bulle générique « Erreur de synchronisation — la dernière version reste enregistrée sur cet appareil », rien dans le cloud, aucun autre message ; la boîte « Quitter le site ? » s'ouvre à chaque fermeture. Les données restent intactes sur l'appareil ; la synchro repart dès que l'état repasse sous la limite.
- **Navigateur** : Chromium observé, test en échec attendu partout. **Trace** : `test-results/` du test `gros-cloud.spec.ts` « l'appli dit pourquoi… » (`test.fail`). **Avis** : bug de l'appli (UX) ; pas de correction dans le moteur de synchro (intouchable).
### RO-02 — deux onglets sans compte : le dernier enregistrement efface l'autre (gênant)
- **Étapes** : 1. Sans compte, ouvrir l'appli dans deux onglets (A et B). 2. Dans A, ajouter « Ajout de A ». 3. Dans B (pas rechargé), ajouter « Ajout de B ». 4. Recharger A.
- **Attendu** : « Alpha, Ajout de A, Ajout de B ». **Observé** : « Alpha, Ajout de B » : B enregistre son état de page entier et efface l'ajout de A, sans prévenir. Connecté, les deux onglets passent par le cloud et finissent identiques (testé, vert).
- **Navigateur** : Chromium observé, test en échec attendu partout. **Trace** : `deux-onglets.spec.ts` « un onglet ne doit pas effacer… » (`test.fail`). **Avis** : bug de l'appli (aucun événement `storage` écouté).

## Tests ignorés (voulus)
- 30 : service worker sur firefox, webkit, edge, mobile-android, mobile-iphone, tablette (consigne : `serviceWorkers: 'block'` partout sauf Chromium).
- 6 : **ENV-FI-01** — les 2 tests d'envoi de fichier (coupure en plein envoi, onglet fermé en plein envoi) sur webkit, tablette, mobile-iphone : le WebKit de Playwright sous Linux ne range pas de Blob dans IndexedDB ; à rejouer sur macOS / iPhone.

## À vérifier sur Safari / iPhone (rien n'est vérifiable ici)
- Service worker : enregistrement, ouverture hors ligne après une visite, bannière « nouvelle version » (Safari iOS en mode « Ajouter à l'écran d'accueil » compris).
- Boîte « Quitter le site ? » : Safari iOS n'affiche en général pas de boîte au `beforeunload` (la dernière version reste sur l'appareil et part au cloud à la prochaine ouverture : à confirmer).
- Quota de la mémoire locale de Safari avec une grande bibliothèque : 0,93 Mo d'état + 2 Mo de journal = 3,2 millions de caractères dans `localStorage` (plafond de Safari ≈ 5 millions).
- Fichier joint de plusieurs morceaux : coupure du réseau et fermeture en plein envoi (ENV-FI-01).
- Vitesse d'ouverture et défilement avec 3 850 exercices sur un iPhone réel (aucun seuil chronométré dans les tests : la CI est trop variable).

## Vérifications
- Module sur Chromium (37 / 37) ; 7 projets en conditions CI, 2 passages : 223 réussies / 36 ignorées / 0 échoué chacun ; `npm run test:e2e:envoi` vert (Chromium 1 420 réussies, 2 ignorées ; autres projets 3 226 réussies, 171 ignorées ; 0 échoué). Bancs historiques et `compte_cloud_test` non rejoués (seul `tests/e2e` et la documentation ont changé).

## Audit « indépendance de l'heure » (partie 2)
- Méthode : `date -u -s` (heure système réglée, toujours restaurée ensuite : écart final vérifié), suite Chromium COMPLÈTE dans des émulateurs neufs, `retries=0`, 3 workers.
  - **17/12 23:01 UTC (Paris = 18/12 00:01)** : 1 420 réussies, 2 ignorées, **0 échoué** (15 min, jusqu'à 23:16).
  - **Bonus 31/12 23:01 UTC (Paris = 1ᵉʳ janvier 2027 00:01)** : 1 420 réussies, 2 ignorées, **0 échoué**.
  - **7 projets à 23:30 UTC** sur robustesse + donnees + `outils/progressions` (les modules corrigés ce jour) : 1 513 réussies, 90 ignorées (36 robustesse + 54 ENV-FI-01 de `donnees`), **0 échoué**.
- Constat : aucun test à corriger. Les `new Date()` / `Date.now()` restants (≈ 25 lignes, `grep` sur `tests/e2e`) ne servent qu'à dater `updatedAt` / `deletedAt` / `addedAt` de données de départ ou à rendre uniques des adresses de comptes fictifs ; toutes les dates AFFICHÉES ou comparées sont fixes (horloge de la page figée, `MAINTENANT`, `MIDI`, `jourParis`).
- Limites : l'heure d'été (UTC + 2, fenêtre 22 h – minuit UTC) n'a pas été rejouée ; `Date.now()` de `aide-synchro.adresse` ne dépend pas du jour.
