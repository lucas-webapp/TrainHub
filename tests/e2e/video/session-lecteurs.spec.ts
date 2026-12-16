// MODULE « video » — LECTEURS SOUS LA SESSION GUIDÉE (déroulé). Observé en boîte noire (13/12/2026) : l'exercice en cours montre un lecteur par lien YouTube (colonne élargie), précédés du bouton
// « ▾ Vidéos YouTube (n) — masquer/afficher » (réglage de l'appareil : masquées, RIEN n'est chargé) ; le ✕ de chaque carte la retire de CETTE session seulement (le lien reste dans l'exercice, « ▶ Réafficher « nom » »
// la ramène) ; les liens YouTube restent aussi sous forme de puces cliquables. Un clic DANS la vidéo donne le clavier à YouTube : la carte s'entoure d'un liseré tant qu'un raccourci de TrainHub est en concurrence.
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

const ID2 = 'zyxwvutsrq';
const VI04 = 'VI-04 : sous Firefox, un clic dans la vidéo met bien le focus dans l\'iframe (document.activeElement) mais Firefox n\'envoie pas blur / focus à la fenêtre : la carte n\'a pas son liseré et le journal ne note pas la prise du clavier';
const DEUX = [{ titre: 'Gamme', liens: [{ label: 'Tablature', url: V.WATCH() }, { label: 'Sans basse', url: V.WATCH(ID2) }] }, { titre: 'Arpèges', liens: [{ label: 'Démo arpèges', url: V.WATCH('arpeges001') }] }, { titre: 'Rythme' }];

test.describe('Vidéo : lecteurs sous la session @video', () => {
  test('le déroulé montre un lecteur par lien YouTube de l\'exercice en cours, avec leur nom, et le bouton « Vidéos YouTube (2) » @critique @smoke', async ({ page, ouvrirAppli, baseURL, garde }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await expect(V.cartes(page)).toHaveCount(2);
    await expect(V.titreCarte(page.locator('.gs-run-colmain, .gs-main-run'))).toHaveText(['Tablature', 'Sans basse']);
    await expect(V.basculeSession(page)).toHaveText('▾ Vidéos YouTube (2) — masquer');
    await expect(page.locator('.gs-main-run')).toHaveClass(/gs-main-wide/);
    await V.lecteurPret(page, V.ID); await V.lecteurPret(page, ID2);
    expect(await V.crees(page)).toEqual([V.ID, ID2]);
    expect(await V.appels(page)).toEqual([]);
    // Les liens YouTube restent aussi accessibles d'un clic sous forme de puces.
    await expect(page.locator('.gs-run-resources a.link-chip')).toHaveCount(2);
    expect(garde.bloquees).toEqual([]);
  });

  test('un exercice sans lien YouTube n\'a ni lecteur ni bouton ; passer à l\'exercice suivant change les lecteurs @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID);
    await page.getByRole('button', { name: 'Suivant →' }).click();
    await expect(page.locator('.gs-run-title')).toHaveText('Arpèges');
    await expect(V.cartes(page)).toHaveCount(1);
    await expect(V.titreCarte(V.carte(page))).toHaveText('Démo arpèges');
    await expect(V.basculeSession(page)).toHaveText('▾ Vidéos YouTube (1) — masquer');
    await V.lecteurPret(page, 'arpeges001');
    await page.getByRole('button', { name: 'Suivant →' }).click();
    await expect(page.locator('.gs-run-title')).toHaveText('Rythme');
    await expect(V.cartes(page)).toHaveCount(0);
    await expect(V.basculeSession(page)).toHaveCount(0);
    await expect(page.locator('.gs-main-run')).not.toHaveClass(/gs-main-wide/);
    await page.getByRole('button', { name: '← Précédent' }).click();
    await expect(V.cartes(page)).toHaveCount(1);
    expect(await V.crees(page)).toEqual([V.ID, ID2, 'arpeges001', 'arpeges001']);   // un lecteur neuf à chaque retour sur l'exercice
  });

  test('« masquer » cache les lecteurs, ne charge plus rien, et se retient pour les exercices suivants ; « afficher » recrée les lecteurs @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID);
    await V.basculeSession(page).click();
    await expect(V.cartes(page)).toHaveCount(0);
    await expect(V.basculeSession(page)).toHaveText('▸ Vidéos YouTube (2) — afficher');
    expect(await V.reglage(page, 'trainhub.ytShown.v1')).toBe('0');
    await page.getByRole('button', { name: 'Suivant →' }).click();
    await expect(page.locator('.gs-run-title')).toHaveText('Arpèges');
    await expect(V.basculeSession(page)).toHaveText('▸ Vidéos YouTube (1) — afficher');
    await expect(V.cartes(page)).toHaveCount(0);
    expect(await V.crees(page)).toEqual([V.ID, ID2]);   // rien n'a été chargé pour l'exercice suivant
    await V.basculeSession(page).click();
    await expect(V.cartes(page)).toHaveCount(1);
    expect(await V.reglage(page, 'trainhub.ytShown.v1')).toBe('1');
    await V.lecteurPret(page, 'arpeges001');
  });

  test('lecteurs masqués au départ (réglage de l\'appareil) : aucun lecteur n\'est chargé à l\'ouverture du déroulé', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX, {}, { 'trainhub.ytShown.v1': '0' });
    await expect(V.basculeSession(page)).toHaveText('▸ Vidéos YouTube (2) — afficher');
    await expect(V.cartes(page)).toHaveCount(0);
    expect(await V.crees(page)).toEqual([]);
  });

  test('le ✕ « Fermer la vidéo » retire le lecteur de CETTE session seulement : « Réafficher » le ramène, le lien reste dans l\'exercice @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID); await V.lecteurPret(page, ID2);
    await V.boutonFermer(V.carte(page, 0)).click();
    await expect(V.cartes(page)).toHaveCount(1);
    await expect(V.titreCarte(V.carte(page))).toHaveText('Sans basse');
    await expect(V.reafficher(page, 'Tablature')).toBeVisible();
    // Retenu dans la session enregistrée, pas dans l'exercice.
    const etat = await V.lireEtat(page);
    expect(etat.settings.guidedSessions[0].steps[0].hidden).toEqual(['link:Gamme-0']);
    expect((await V.exo(page, 'Gamme')).links).toHaveLength(2);
    await V.reafficher(page, 'Tablature').click();
    await expect(V.cartes(page)).toHaveCount(2);
    await expect(V.reafficher(page)).toHaveCount(0);
    expect((await V.lireEtat(page)).settings.guidedSessions[0].steps[0].hidden).toEqual([]);
  });

  test('fermer toutes les vidéos d\'un exercice laisse les boutons « Réafficher » ; passer à un autre exercice n\'est pas touché', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID);
    await V.boutonFermer(V.carte(page, 0)).click();
    await V.boutonFermer(V.carte(page, 0)).click();
    await expect(V.cartes(page)).toHaveCount(0);
    await expect(V.reafficher(page)).toHaveCount(2);
    await page.getByRole('button', { name: 'Suivant →' }).click();
    await expect(V.cartes(page)).toHaveCount(1);
    await expect(V.reafficher(page)).toHaveCount(0);
  });

  test('dans la fiche (hors session) les cartes n\'ont pas de ✕ « Fermer la vidéo » : le masquage par session n\'y a pas de sens', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await expect(V.carte(page)).toBeVisible();
    await expect(V.boutonFermer(V.carte(page))).toHaveCount(0);
  });

  test('un clic DANS la vidéo donne le clavier à YouTube : la carte s\'entoure d\'un liseré (pas de pastille) ; un clic ailleurs le rend à l\'appli', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    test.fail(browserName === 'firefox', VI04);
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID);
    const c = V.carte(page, 0);
    await expect(c).not.toHaveClass(/gs-yt-kbd/);
    await V.cadre(c).locator('#pp').click();
    await expect(c).toHaveClass(/gs-yt-kbd/);
    await expect(page.locator('.gs-yt-kbd-badge')).toHaveCount(0);
    expect(await c.innerText()).not.toContain('Clavier');
    await page.locator('.gs-run-title').click();
    await expect(c).not.toHaveClass(/gs-yt-kbd/);
    await V.attendreJournal(page, /Tablature : fenêtre (au premier plan|sans focus \(clic dans la vidéo \?\)), focus dans la vidéo/);
  });

  test('pendant que la vidéo a le clavier, l\'Espace n\'arrive pas à la session (il appartient à YouTube) ; il met de nouveau la session en pause après un clic ailleurs', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID);
    await V.cadre(V.carte(page, 0)).locator('#pp').click();
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME');
    await page.keyboard.press('Space');   // sans métronome ni lecteur audio ouvert, un seul Espace suffit à la session
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await page.locator('.gs-run-title').click();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Reprendre', exact: true })).toBeVisible();
  });

  test('hors session, un clic dans la vidéo ne met aucun liseré (aucun raccourci de l\'appli en concurrence)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.cadre(V.carte(page)).locator('#pp').click();
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(1);
    await expect(V.carte(page)).not.toHaveClass(/gs-yt-kbd/);
  });

  test('en entraînement libre aussi, la vidéo qui a le clavier est entourée', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    test.fail(browserName === 'firefox', VI04);
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatAvecVideos({ label: 'Tuto', url: V.WATCH() }) });
    await V.ouvrirTechnique(page);
    const f = V.fiche(page, 'Gamme');
    await V.ouvrirOnglet(f, 'Vidéos');
    await V.lecteurPret(page);
    await page.getByRole('button', { name: 'Entraînement libre' }).click();
    await expect(V.carte(page)).toBeVisible();
    await V.cadre(V.carte(page)).locator('#pp').click();
    await expect(V.carte(page)).toHaveClass(/gs-yt-kbd/);
  });

  test('les états annoncés par le lecteur (lecture, pause, terminée) sont écrits au journal des vidéos, avec le nom de la vidéo', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, DEUX);
    await V.lecteurPret(page, V.ID);
    await V.cadre(V.carte(page, 0)).locator('#pp').click();
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(1);
    await V.cadre(V.carte(page, 0)).locator('#pp').click();
    await expect.poll(async () => (await V.joueur(page))!.state).toBe(2);
    await V.forcerEtat(page, V.ID, 0);
    const j = await V.attendreJournal(page, /Tablature : terminée/);
    const dans = j.map((l) => l.split(' | ')[1]).filter((t) => /^Tablature : (lecture|pause|terminée)$/.test(t));
    expect(dans).toEqual(['Tablature : lecture', 'Tablature : pause', 'Tablature : terminée']);
    expect(j[0]).toMatch(/^\d\d-\d\d \d\d:\d\d:\d\d\.\d{3} (visible|masquée)/);
  });
});
