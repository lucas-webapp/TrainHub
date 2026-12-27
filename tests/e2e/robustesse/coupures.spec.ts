// MODULE « robustesse » — COUPURES ET JETON, émulateurs seulement. Observé en boîte noire (17/12/2026, Chromium) :
//  • un fichier joint est envoyé en morceaux de 800 Kio (documents `trainhub-file-<cid>-<n>`) ; si le réseau tombe en cours d'envoi, des morceaux sont déjà arrivés mais la fiche n'est PAS marquée `cloud` ; au retour du réseau l'envoi
//    se termine tout seul (3 morceaux, `chunks: 3`, `cloud: true`), même si l'onglet a été fermé entre-temps (il reprend à la prochaine ouverture) ;
//  • une connexion lancée hors réseau échoue proprement (`auth/network-request-failed`) : l'appli reste « non connectée » et utilisable, rien n'est perdu ; une fois le réseau revenu, la connexion et l'envoi se font ;
//  • jeton d'identité périmé à l'ouverture : le SDK le renouvelle tout seul (la synchro continue) ; si le renouvellement est refusé (compte supprimé côté serveur), l'appli repasse « non connectée » (bouton « Se connecter »),
//    garde les données de l'appareil et les envoie à la nouvelle connexion.
// LIMITE D'ENVIRONNEMENT (ENV-FI-01) : WebKit sous Linux ne range pas de Blob dans IndexedDB : les tests de fichier joint y sont `fixme`.
import { test, expect, adresse, attendreTitresCloud, attendreTitresLocaux, document, documents, lancerConnexion, pastille, pilule } from '../synchro/aide-synchro';
import { ajouterExercice, titresVue } from '../bibliotheque/aide-bibliotheque';
import { ajouterFichier, etatFiche, exo, fiche, ouvrirOnglet, ouvrirTechnique, octetsDuPdfOuvert, sansBlobIndexedDB } from '../fiche/aide-fiche';
import { couperPendantEnvoiDeFichier, grosFichier, ECHEC_RESEAU_WEBKIT, perimerJeton, supprimerCompteFictif, surveillerErreurs, attendreSynchro, connecter } from './aide-robustesse';

test.describe.configure({ timeout: 120_000 });
const FICHIER = grosFichier('recueil.pdf', 3_400_000), MORCEAUX = [0, 1, 2, 3, 4];   // 5 morceaux de 800 Kio au plus, envoyés par trois : la coupure tombe entre les deux envois (v310 : trois morceaux partaient d'un seul coup)
const morceauxDuCloud = async (uid: string) => (await documents(uid)).filter((d) => d.startsWith('trainhub-file-'));
const connexionSeule = (page: any, email: string) => page.evaluate(async (e: string) => {
  const fb = (window as any).firebase;
  try {
    await fb.auth().signInWithCredential(fb.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: 'g-' + e, email: e, email_verified: true, name: 'Testeur' })));
    return 'connecté';
  } catch (erreur: any) { return String(erreur.code || erreur.message); }
}, email);

test.describe('Robustesse : coupure pendant l\'envoi d\'un fichier @robustesse', () => {
  test('réseau coupé en plein envoi : des morceaux sont dans le cloud mais la fiche n\'est pas « cloud » ; au retour tout est complet et un second appareil ouvre le fichier à l\'identique @critique', async ({ page, ouvrirAppli, ouvrirAppareil, browserName }, testInfo) => {
    sansBlobIndexedDB(test, browserName);
    const erreurs = surveillerErreurs(page);
    const email = adresse(testInfo.project.name, 'e2e-coupure-fichier');
    await ouvrirAppli({ etat: etatFiche(['Gamme']) });
    const uid = await connecter(page, email);
    await ouvrirTechnique(page);
    const coupure = await couperPendantEnvoiDeFichier(page.context(), uid);
    await ajouterFichier(page, fiche(page, 'Gamme'), FICHIER);
    await coupure.declenchee;

    const partiels = await morceauxDuCloud(uid);
    expect(partiels.length).toBeGreaterThan(0);
    expect(partiels.length).toBeLessThan(5);                       // l'envoi est resté à moitié
    await expect(pastille(page)).not.toHaveAttribute('data-etat', 'synced');
    const meta = (await exo(page, 'Gamme')).files[0];
    expect(meta.cloud).toBeFalsy();                                 // jamais annoncé « dans le cloud » avec des morceaux manquants
    expect(meta.size).toBe(FICHIER.buffer.length);

    await coupure.rebrancher();
    await expect.poll(async () => (await exo(page, 'Gamme')).files[0].cloud, { message: 'l\'envoi se termine au retour du réseau', timeout: 40_000 }).toBe(true);
    const fin = (await exo(page, 'Gamme')).files[0];
    expect(fin.chunks).toBe(5);
    const cid = fin.cid || fin.id;
    expect(await morceauxDuCloud(uid)).toEqual(MORCEAUX.map((i) => `trainhub-file-${cid}-${i}`));
    await attendreSynchro(page);
    const octets = Buffer.concat(await Promise.all(MORCEAUX.map(async (i) => Buffer.from((await document(uid, `trainhub-file-${cid}-${i}`)).bytes, 'base64'))));
    expect(octets.equals(FICHIER.buffer)).toBe(true);

    const b = await ouvrirAppareil();
    await connecter(b, email);
    await ouvrirTechnique(b);
    const fb = fiche(b, 'Gamme');
    await ouvrirOnglet(fb, 'Liens et fichiers');
    const bouton = fb.getByRole('button', { name: /^recueil\.pdf\b/ });
    await expect(bouton).toBeVisible({ timeout: 20_000 });
    expect(await octetsDuPdfOuvert(b, () => bouton.click())).toEqual(FICHIER.buffer);
    expect(erreurs.liste).toEqual([]);
  });

  test('onglet fermé en plein envoi : le fichier reste sur l\'appareil, et l\'envoi reprend et s\'achève à la prochaine ouverture @critique', async ({ page, ouvrirAppli, context, browserName }, testInfo) => {
    sansBlobIndexedDB(test, browserName);
    await ouvrirAppli({ etat: etatFiche(['Gamme']) });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-ferme-fichier'));
    await ouvrirTechnique(page);
    const coupure = await couperPendantEnvoiDeFichier(context, uid);
    await ajouterFichier(page, fiche(page, 'Gamme'), FICHIER);
    await coupure.declenchee;
    await expect(pastille(page)).toHaveAttribute('data-etat', 'syncing');

    const boites: string[] = [];
    page.on('dialog', async (d) => { boites.push(d.type()); await d.accept(); });
    await page.close({ runBeforeUnload: true });
    await expect.poll(() => page.isClosed()).toBe(true);
    expect(boites).toEqual(['beforeunload']);                       // fermer en plein envoi prévient
    expect((await morceauxDuCloud(uid)).length).toBeLessThan(5);

    await coupure.rebrancher();
    const rouvert = await context.newPage();
    await rouvert.goto('/index.html');
    await expect(rouvert.locator('#folder-container')).toBeAttached();
    await expect.poll(() => exo(rouvert, 'Gamme').then((e) => e.files[0].cloud), { timeout: 40_000 }).toBe(true);
    expect((await exo(rouvert, 'Gamme')).files[0].chunks).toBe(5);
    expect(await morceauxDuCloud(uid)).toHaveLength(5);
    await attendreSynchro(rouvert);
  });
});

test.describe('Robustesse : connexion hors réseau et jeton expiré @robustesse', () => {
  test('connexion lancée hors réseau : elle échoue sans rien casser (non connecté, données intactes, appli utilisable) ; le réseau revenu, on se connecte et tout part @critique', async ({ page, ouvrirAppli }, testInfo) => {
    const erreurs = surveillerErreurs(page);
    const email = adresse(testInfo.project.name, 'e2e-connexion-coupee');
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    await page.context().setOffline(true);
    expect(await connexionSeule(page, email)).toBe('auth/network-request-failed');
    await expect(pilule(page)).toBeHidden();
    await expect(page.locator('#google-signin-btn')).toBeVisible();
    await expect(pastille(page)).not.toHaveAttribute('data-etat', /^(synced|syncing|pending|error)$/);
    await ajouterExercice(page, 'Pendant la coupure');
    await attendreTitresLocaux(page, ['Alpha', 'Pendant la coupure']);

    await page.context().setOffline(false);
    const uid = await lancerConnexion(page, email);
    await attendreSynchro(page);
    await attendreTitresCloud(uid, ['Alpha', 'Pendant la coupure']);
    await expect(pilule(page)).toBeVisible();
    expect(erreurs.liste).toEqual([]);
  });

  test('connexion réussie mais Firestore injoignable : pastille « erreur », données gardées sur l\'appareil ; quand il revient, l\'envoi se fait @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const firestore = /127\.0\.0\.1:8180\//;
    await page.context().route(firestore, (r) => r.abort('internetdisconnected'));
    const uid = await lancerConnexion(page, adresse(testInfo.project.name, 'e2e-firestore-coupe'));
    await expect(pilule(page)).toBeVisible({ timeout: 15_000 });
    await expect(pastille(page)).toHaveAttribute('data-etat', /^(error|syncing)$/, { timeout: 30_000 });
    await ajouterExercice(page, 'Sans Firestore');
    await attendreTitresLocaux(page, ['Alpha', 'Sans Firestore']);
    await page.context().unroute(firestore);
    await attendreSynchro(page);
    await attendreTitresCloud(uid, ['Alpha', 'Sans Firestore']);
  });

  test('jeton périmé à l\'ouverture : le SDK le renouvelle tout seul, on reste connecté et la synchro continue @critique', async ({ page, ouvrirAppli }, testInfo) => {
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-jeton-renouvele'));
    await attendreTitresCloud(uid, ['Alpha']);
    expect(await perimerJeton(page)).toBe(1);
    await page.reload();
    await expect(pilule(page)).toBeVisible({ timeout: 15_000 });
    await attendreSynchro(page);
    await ajouterExercice(page, 'Après renouvellement');
    await attendreSynchro(page);
    await attendreTitresCloud(uid, ['Alpha', 'Après renouvellement']);
  });

  test('jeton périmé et renouvellement refusé (compte supprimé côté serveur) : l\'appli repasse « non connectée », garde tout sur l\'appareil, et l\'envoie à la nouvelle connexion @critique', async ({ page, ouvrirAppli }, testInfo) => {
    const erreurs = surveillerErreurs(page, ECHEC_RESEAU_WEBKIT);
    const email = adresse(testInfo.project.name, 'e2e-jeton-refuse');
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const ancien = await connecter(page, email);
    await attendreTitresCloud(ancien, ['Alpha']);
    expect(await perimerJeton(page)).toBe(1);
    await supprimerCompteFictif(ancien);
    await page.reload();
    await expect(page.locator('#google-signin-btn')).toBeVisible({ timeout: 20_000 });
    await expect(pilule(page)).toBeHidden();
    expect(await titresVue(page)).toEqual(['Alpha']);
    await ajouterExercice(page, 'Hors compte');
    await attendreTitresLocaux(page, ['Alpha', 'Hors compte']);
    expect(await documents(ancien)).toEqual(['trainhub']);          // l'ancien compte n'a rien reçu de plus

    const nouveau = await lancerConnexion(page, email);            // même adresse, nouveau compte (l'ancien n'existe plus)
    expect(nouveau).not.toBe(ancien);
    await attendreSynchro(page);
    await attendreTitresCloud(nouveau, ['Alpha', 'Hors compte']);
    expect(erreurs.liste).toEqual([]);
  });
});
