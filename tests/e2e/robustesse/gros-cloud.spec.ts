// MODULE « robustesse » — TRÈS GROS CONTENU DANS LE CLOUD (émulateur Firestore). Observé en boîte noire (17/12/2026, Chromium) : un document Firestore ne peut pas dépasser 1 Mio. L'état entier de la bibliothèque est UN
// document (`trainhub`) : 3 850 exercices avec notes (≈ 0,93 Mo de JSON) passent ; ≈ 1,05 Mo ne passent plus. Le journal, lui, est découpé par mois (`trainhub-log-AAAA-MM`) : 3 000 séances ≈ 2 Mo passent sans souci.
// Au-delà de la limite : pastille « trop volumineux » (v295, RO-01 ; avant : « erreur » et une info-bulle générique), qui dit la taille, la limite et que tout reste sur l'appareil ; rien dans le cloud.
import { test, expect, adresse, document, documents, etatsPastille, lancerConnexion, noterEtatsPastille, pastille, exercicesDe } from '../synchro/aide-synchro';
import { etatBibliotheque, ajouterExercice, lireEtat, ouvrirChapitre } from '../bibliotheque/aide-bibliotheque';
import { exporterJson, importerEtConfirmer, fichierJson } from '../donnees/aide-donnees';
import { ECHEC_RESEAU_WEBKIT, GRANDE, NB_SEANCES, MAINTENANT_RO, figerHorloge, grandJournal, grandeBibliotheque, surveillerErreurs, attendreSynchro, connecter } from './aide-robustesse';

test.describe.configure({ timeout: 150_000 });
test.beforeEach(async ({ page }) => { await figerHorloge(page); });   // jamais l'heure réelle

const nbLocaux = async (page: any) => exercicesDe(await lireEtat(page)).length;
const seancesLocales = (page: any) => page.evaluate(() => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/^trainhub\.log\.\d{4}-\d{2}$/.test(k)) n += JSON.parse(localStorage.getItem(k)!).records.length; } return n; });
const garde = (page: any) => page.evaluate(() => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });
const MOIS = Array.from({ length: 11 }, (_, i) => `trainhub-log-2026-${String(i + 1).padStart(2, '0')}`);
/** Une bibliothèque dont le document principal dépasse 1 Mio (3 850 exercices, notes plus longues : ≈ 1,17 Mo de JSON). */
const TROP_GRANDE = { ...GRANDE, lettresNotes: 130 };

test.describe('Robustesse : très gros contenu dans le cloud @robustesse @synchro', () => {
  test('3 850 exercices (≈ 0,93 Mo) et 3 000 séances : tout est envoyé (un document principal + un par mois), et un second appareil reçoit tout @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const erreurs = surveillerErreurs(page);
    const espaces = grandeBibliotheque(GRANDE);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(espaces), reglages: grandJournal(NB_SEANCES, espaces, MAINTENANT_RO.getTime()) });
    const email = adresse(testInfo.project.name, 'e2e-gros');
    const uid = await connecter(page, email);
    await expect.poll(() => documents(uid), { message: 'un document par mois du journal', timeout: 60_000 }).toEqual(['trainhub', ...MOIS]);
    await attendreSynchro(page);
    expect(exercicesDe(await document(uid, 'trainhub'))).toHaveLength(3850);
    let enregistrees = 0;
    for (const m of MOIS) enregistrees += (await document(uid, m)).records.length;
    expect(enregistrees).toBe(NB_SEANCES);

    const b = await ouvrirAppareil({ accueil: 'jamais' });
    await connecter(b, email);
    await expect.poll(() => nbLocaux(b), { timeout: 60_000 }).toBe(3850);
    await expect.poll(() => seancesLocales(b), { timeout: 60_000 }).toBe(NB_SEANCES);
    expect(erreurs.liste).toEqual([]);
  });

  test('une modification de la grande bibliothèque part au cloud et seul le document principal est réécrit (le journal ne bouge pas) @critique', async ({ page, ouvrirAppli }, testInfo) => {
    const espaces = grandeBibliotheque(GRANDE);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(espaces), reglages: grandJournal(NB_SEANCES, espaces, MAINTENANT_RO.getTime()) });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-gros-modif'));
    await expect.poll(() => documents(uid), { timeout: 60_000 }).toEqual(['trainhub', ...MOIS]);
    await attendreSynchro(page);
    const avant = await Promise.all(MOIS.map((m) => document(uid, m).then((d) => d.updatedAt)));
    await ouvrirChapitre(page, 'Chapitre 2');
    await ajouterExercice(page, 'Ajouté au cloud');
    await expect.poll(async () => exercicesDe(await document(uid, 'trainhub')).length, { timeout: 30_000 }).toBe(3851);
    await attendreSynchro(page);
    expect(await Promise.all(MOIS.map((m) => document(uid, m).then((d) => d.updatedAt)))).toEqual(avant);
  });

  test('document principal au-delà de 1 Mio : pastille « trop volumineux », rien dans le cloud, mais tout reste sur l\'appareil, l\'appli reste utilisable et avertit avant de fermer @critique', async ({ page, ouvrirAppli }, testInfo) => {
    const erreurs = surveillerErreurs(page, ECHEC_RESEAU_WEBKIT);
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(grandeBibliotheque(TROP_GRANDE)) });
    const uid = await lancerConnexion(page, adresse(testInfo.project.name, 'e2e-trop-gros'));
    await expect(pastille(page)).toHaveAttribute('data-etat', 'toolarge', { timeout: 60_000 });
    expect(await documents(uid)).toEqual([]);   // rien de partiel dans le cloud
    expect(await nbLocaux(page)).toBe(3850);
    expect(await garde(page)).toBe(true);        // fermer maintenant ferait perdre la dernière version du cloud : l'appli prévient
    await ouvrirChapitre(page, 'Chapitre 1');
    await ajouterExercice(page, 'Encore un');
    await expect.poll(() => nbLocaux(page)).toBe(3851);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await nbLocaux(page)).toBe(3851);
    await expect(pastille(page)).toHaveAttribute('data-etat', 'toolarge', { timeout: 60_000 });
    expect(erreurs.liste).toEqual([]);
  });

  test('trop volumineux alors que le cloud garde une version plus ancienne : la pastille ne passe pas à « Synchronisé » (rien n\'est parti) @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ accueil: 'jamais', exercices: [{ titre: 'Petit' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-trop-gros-ancien'));
    await expect.poll(async () => exercicesDe(await document(uid, 'trainhub')).map((e) => e.title)).toEqual(['Petit']);
    await page.clock.setFixedTime(new Date(Date.now() + 60_000));   // l'état de départ porte l'heure réelle : la grande bibliothèque doit être plus récente que lui
    await importerEtConfirmer(page, fichierJson('grande.json', JSON.stringify(etatBibliotheque(grandeBibliotheque(TROP_GRANDE)))));
    await expect(pastille(page)).toHaveAttribute('data-etat', /^(error|toolarge)$/, { timeout: 60_000 });
    await page.reload();                                    // à la réouverture aussi : l'écoute du cloud y relit l'ancienne version
    await noterEtatsPastille(page);
    await expect.poll(async () => (await etatsPastille(page)).some((e) => /^(error|toolarge)$/.test(e)), { timeout: 60_000 }).toBe(true);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 2500)));   // laisse arriver ce que l'écoute du cloud renvoie
    expect(await etatsPastille(page)).not.toContain('synced');
    await expect(pastille(page)).toHaveAttribute('data-etat', /^(error|toolarge)$/);
    expect(await nbLocaux(page)).toBe(3850);
    expect(exercicesDe(await document(uid, 'trainhub')).map((e) => e.title)).toEqual(['Petit']);
  });

  test('document principal au-delà de 1 Mio : l\'appli dit pourquoi la synchro ne passe pas (données trop volumineuses)', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(grandeBibliotheque(TROP_GRANDE)) });
    await lancerConnexion(page, adresse(testInfo.project.name, 'e2e-trop-gros-msg'));
    await expect(pastille(page)).toHaveAttribute('data-etat', 'toolarge', { timeout: 60_000 });
    const dit = async () => `${await pastille(page).getAttribute('title')} ${await pastille(page).getAttribute('aria-label')} ${await page.locator('.toast').allInnerTexts()}`;
    expect(await dit()).toMatch(/volumineu|trop (gros|grand|lourd)|taille|limite|1 ?Mo|Mio/i);
  });

  test('retour sous la limite : importer une sauvegarde plus petite relance la synchro, le cloud reçoit le nouvel état @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    await ouvrirAppli({ accueil: 'jamais', etat: etatBibliotheque(grandeBibliotheque(TROP_GRANDE)) });
    const uid = await lancerConnexion(page, adresse(testInfo.project.name, 'e2e-retour-limite'));
    await expect(pastille(page)).toHaveAttribute('data-etat', 'toolarge', { timeout: 60_000 });
    // Une petite sauvegarde, fabriquée par un autre appareil (sans compte).
    const petit = await ouvrirAppareil({ accueil: 'jamais', exercices: [{ titre: 'Petit 1' }, { titre: 'Petit 2' }] });
    const sauvegarde = await exporterJson(petit);
    await importerEtConfirmer(page, fichierJson('petite.json', sauvegarde.texte));
    await attendreSynchro(page);
    expect(exercicesDe(await document(uid, 'trainhub')).map((e) => e.title)).toEqual(['Petit 1', 'Petit 2']);
    expect(await nbLocaux(page)).toBe(2);
  });
});
