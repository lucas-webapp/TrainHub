// MODULE « audio » — LECTEUR : volume, « muet », vitesse de lecture (25 à 150 %), boucle. Observé en boîte noire (13/12/2026) : le volume est commun à tous les morceaux et retenu (`trainhub.audioVol`, 0 à 1) ; « muet » est un choix
// du moment (non retenu) ; la vitesse est PROPRE à chaque morceau (retenue dans la liste, `rate` en fraction de 1) et la dernière choisie sert de départ aux suivants (`trainhub.audioRate`) ; la hauteur est conservée
// (`preservesPitch`) ; la boucle est retenue (`trainhub.audioLoop`). On vérifie ce que l'appli DEMANDE à l'élément <audio> (appels espionnés) et ce qu'elle retient, jamais le son.
// ⚠ WebKit-Linux relit un volume de 0,8 sur un élément neuf auquel on a demandé 1 (mesuré le 13/12/2026) : les contrôles du volume passent donc par les appels espionnés, pas par la relecture.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

const dernier = async (page: import('@playwright/test').Page, type: string) => { const e = await A.evenements(page, type); return e[e.length - 1]?.v as number; };

test.describe('Audio : volume, vitesse et boucle du lecteur @audio', () => {
  test('le curseur « Volume » règle l\'élément, affiche « N % » et se retient d\'une ouverture à l\'autre @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await expect(A.volume(page)).toHaveValue('100');
    await expect(A.texteVolume(page)).toHaveText('100 %');
    await A.volume(page).fill('30');
    await expect(A.texteVolume(page)).toHaveText('30 %');
    expect(await dernier(page, 'volume')).toBeCloseTo(0.3, 2);
    expect(await A.memoire(page, 'trainhub.audioVol')).toBe('0.3');
    await A.volume(page).fill('0');
    await expect(A.texteVolume(page)).toHaveText('0 %');
    expect(await dernier(page, 'volume')).toBe(0);
    await A.volume(page).fill('65');
    await A.fermer(page).click();
    await page.reload();
    await A.boutonLecteur(page).click();
    await expect(A.volume(page)).toHaveValue('65');
    await expect(A.texteVolume(page)).toHaveText('65 %');
  });

  test('« Couper / rétablir le son » : l\'élément est rendu muet (le curseur ne bouge pas), un second appui le rétablit ; toucher au curseur rétablit aussi', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.volume(page).fill('40');
    await A.muet(page).click();
    await expect(A.texteVolume(page)).toHaveText('muet');
    await expect(A.volume(page)).toHaveValue('40');
    await expect.poll(async () => (await A.media(page)).muted).toBe(true);
    await A.muet(page).click();
    await expect(A.texteVolume(page)).toHaveText('40 %');
    await expect.poll(async () => (await A.media(page)).muted).toBe(false);
    // Muet puis un geste sur le curseur : le son revient.
    await A.muet(page).click();
    await expect.poll(async () => (await A.media(page)).muted).toBe(true);
    await A.volume(page).fill('55');
    await expect(A.texteVolume(page)).toHaveText('55 %');
    await expect.poll(async () => (await A.media(page)).muted).toBe(false);
    // « Muet » n'est pas retenu : seul le niveau l'est.
    expect(await A.memoire(page, 'trainhub.audioVol')).toBe('0.55');
  });

  test('la vitesse : curseur (pas de 5 %), boutons − et +, clic sur « 100 % » ; l\'élément reçoit la vitesse, la hauteur est conservée @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await expect(A.vitesse(page)).toHaveAttribute('min', '25');
    await expect(A.vitesse(page)).toHaveAttribute('max', '150');
    await expect(A.vitesse(page)).toHaveAttribute('step', '5');
    await expect(A.texteVitesse(page)).toHaveText('100 %');
    await A.vitesse(page).fill('50');
    await expect(A.texteVitesse(page)).toHaveText('50 %');
    await expect.poll(async () => (await A.media(page)).rate).toBe(0.5);
    expect(await dernier(page, 'playbackRate')).toBe(0.5);
    await A.ralentir(page).click();
    await expect(A.texteVitesse(page)).toHaveText('45 %');
    await expect.poll(async () => (await A.media(page)).rate).toBeCloseTo(0.45, 5);
    await A.accelerer(page).click();
    await A.accelerer(page).click();
    await expect(A.texteVitesse(page)).toHaveText('55 %');
    await expect.poll(async () => (await A.media(page)).rate).toBeCloseTo(0.55, 5);
    expect((await A.media(page)).pitch).toBe(true);   // plus lent ≠ plus grave
    await A.texteVitesse(page).click();   // un clic sur le chiffre : vitesse normale
    await expect(A.texteVitesse(page)).toHaveText('100 %');
    await expect(A.vitesse(page)).toHaveValue('100');
    await expect.poll(async () => (await A.media(page)).rate).toBe(1);
    await A.vitesse(page).fill('70');
    await A.vitesseNormale(page).click();   // l'icône aussi
    await expect(A.texteVitesse(page)).toHaveText('100 %');
  });

  test('la vitesse reste entre 25 % et 150 % : les boutons s\'arrêtent aux bornes', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.vitesse(page).fill('30');
    await A.ralentir(page).click();
    await expect(A.texteVitesse(page)).toHaveText('25 %');
    await A.ralentir(page).click();
    await expect(A.texteVitesse(page)).toHaveText('25 %');
    expect(await dernier(page, 'playbackRate')).toBe(0.25);
    await A.vitesse(page).fill('145');
    await A.accelerer(page).click();
    await expect(A.texteVitesse(page)).toHaveText('150 %');
    await A.accelerer(page).click();
    await expect(A.texteVitesse(page)).toHaveText('150 %');
    expect(await dernier(page, 'playbackRate')).toBe(1.5);
    await expect.poll(async () => (await A.media(page)).rate).toBe(1.5);
  });

  test('la vitesse est propre à chaque morceau : retenue dans la liste, gardée quand on change d\'onglet, la dernière choisie sert de départ au suivant', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Un' }, { nom: 'Deux', fichier: 'orig_apres.mp3' }]);
    await A.vitesse(page).fill('60');
    await expect.poll(async () => (await A.listeRetenue(page))?.tracks[0].rate).toBe(0.6);
    await A.onglets(page).nth(1).click();
    // Le 2e morceau n'avait pas de vitesse : il prend celle qui vient d'être choisie (« la dernière retenue sert de départ »), puis vit sa vie.
    await expect(A.texteVitesse(page)).toHaveText('60 %');
    await A.vitesse(page).fill('130');
    await expect.poll(async () => (await A.listeRetenue(page))?.tracks.map((t) => t.rate)).toEqual([0.6, 1.3]);
    await A.onglets(page).nth(0).click();
    await expect(A.texteVitesse(page)).toHaveText('60 %');
    await expect.poll(async () => (await A.media(page)).rate).toBeCloseTo(0.6, 5);
    await A.onglets(page).nth(1).click();
    await expect(A.texteVitesse(page)).toHaveText('130 %');
    await expect.poll(async () => (await A.media(page)).rate).toBeCloseTo(1.3, 5);
    // Fermer puis rouvrir : les deux vitesses sont retrouvées.
    await A.fermer(page).click();
    await page.reload();
    await A.boutonLecteur(page).click();
    await A.attendreChargement(page);
    await expect(A.texteVitesse(page)).toHaveText('130 %');
    await A.onglets(page).nth(0).click();
    await expect(A.texteVitesse(page)).toHaveText('60 %');
  });

  test('une vitesse enregistrée hors des bornes (donnée abîmée) est ramenée dans la plage au lieu de casser le lecteur', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Fou', rate: 9 }]);
    await expect(A.texteVitesse(page)).toHaveText('150 %');
    await expect.poll(async () => (await A.media(page)).rate).toBe(1.5);
  });

  test('la boucle : le bouton s\'allume (aria-pressed), l\'élément passe en « loop », le choix est retenu, éteint il est retenu éteint @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await expect(A.boucle(page)).toHaveAttribute('aria-pressed', 'false');
    await A.boucle(page).click();
    await expect(A.boucle(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(A.boucle(page)).toHaveClass(/\bon\b/);
    await expect.poll(async () => (await A.media(page)).loop).toBe(true);
    expect(await A.memoire(page, 'trainhub.audioLoop')).toBe('1');
    await A.boucle(page).click();
    await expect(A.boucle(page)).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await A.media(page)).loop).toBe(false);
    expect(await A.memoire(page, 'trainhub.audioLoop')).toBe('0');
  });

  test('en boucle, à la fin le morceau repart au lieu de s\'arrêter (pas de « fin du fichier » au journal) @critique', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    A.sansDeplacementWebKit(test, browserName);
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.boucle(page).click();
    await expect.poll(async () => (await A.media(page)).loop).toBe(true);
    await A.placer(page, 7.3);
    await A.lecture(page).click();
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t, { message: 'la lecture reboucle (position revenue près du début)' }).toBeLessThan(3);
    expect((await A.media(page)).ended).toBe(false);
    await expect(A.lecture(page)).toHaveAttribute('aria-label', 'Pause');
    expect(await A.lignesDuJournal(page, /fin du fichier/)).toHaveLength(0);
  });

  test('la boucle retenue est reprise à l\'ouverture suivante', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Backing' }], { reglages: { 'trainhub.audioLoop': '1' } });
    await expect(A.boucle(page)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await A.media(page)).loop).toBe(true);
  });

  test('un fichier joint en boucle à 100 % passe par le moteur Web Audio (raccord sans coupure) ; à une autre vitesse, l\'élément reprend la main', async ({ page, ouvrirAppli, browserName }) => {
    A.sansBlobIndexedDB(test, browserName);
    await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    expect(await A.nbContextes(page)).toBe(0);
    expect(await A.evenements(page, 'source')).toHaveLength(0);
    await A.boucle(page).click();
    await expect.poll(() => A.nbContextes(page), { message: 'un contexte audio est créé pour la boucle sans coupure' }).toBeGreaterThanOrEqual(1);
    await expect.poll(async () => (await A.evenements(page, 'source')).length, { message: 'le morceau décodé est rejoué par une source Web Audio (boucle sans coupure)' }).toBeGreaterThanOrEqual(1);
    // À 70 % la boucle reste (l'élément la fait, avec sa petite coupure) : le lecteur ne perd ni la boucle ni la lecture.
    await A.vitesse(page).fill('70');
    await expect.poll(async () => (await A.media(page)).rate).toBeCloseTo(0.7, 5);
    await expect.poll(async () => (await A.media(page)).loop).toBe(true);
    await A.enLecture(page);   // (le fichier s'est lancé à l'ouverture et n'a pas été interrompu)
  });
});
