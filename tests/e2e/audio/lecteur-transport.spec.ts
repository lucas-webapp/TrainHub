// MODULE « audio » — LECTEUR : les commandes de lecture. Observé en boîte noire (13/12/2026) : Recommencer, −5 s, Lecture/Pause (son nom accessible change), +5 s, Stop (arrêt ET retour au début), jauge « Position dans le morceau »
// (0 à 1000), horloges `m:ss`, fin du fichier (le bouton redevient « Lecture », le journal note « fin du fichier »), Espace = lecture / pause tant que le lecteur a un morceau, double Espace = arrêt et retour au début.
// Le morceau est un LIEN vers le MP3 de 8 s du dépôt (servi avec les en-têtes Range par `servirLesSons`) : marche sur tous les navigateurs, WebKit-Linux compris. On lit l'état de l'élément <audio>, jamais le son.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

test.describe('Audio : commandes de lecture du lecteur @audio', () => {
  test('Lecture / Pause : le bouton change de nom, l\'élément joue puis s\'arrête, l\'horloge avance puis se fige @critique', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.enPause(page);
    await expect(A.horloge(page)).toHaveText('0:00');
    // ENV-AU-04 : WebKit-Linux annonce une durée de 0 au chargement, sans nouvel événement : la durée totale n'y est écrite qu'à la première lecture (à vérifier sur Safari : elle doit l'être dès l'ouverture).
    if (browserName !== 'webkit') await expect(A.duree(page)).toHaveText('0:08');
    await A.lecture(page).click();
    await A.enLecture(page);
    await expect(A.duree(page)).toHaveText('0:08');
    await expect.poll(() => A.secondesAffichees(A.horloge(page)), { message: 'l\'horloge avance' }).toBeGreaterThanOrEqual(1);
    await A.lecture(page).click();
    await A.enPause(page);
    const t = (await A.media(page)).t;
    expect(t).toBeGreaterThan(0.5);
    await expect(A.horloge(page)).toHaveText(`0:0${Math.floor(t)}`);
    // Figée : la position ne bouge plus tant qu'on ne relance pas.
    const fige = (await A.media(page)).t;
    await expect.poll(async () => (await A.media(page)).t).toBe(fige);
    expect(await A.evenements(page, 'play')).not.toHaveLength(0);
    expect(await A.evenements(page, 'pause')).not.toHaveLength(0);
  });

  test('Recommencer depuis le début : revient à 0 et joue ; −5 s et +5 s déplacent de cinq secondes, sans dépasser le début ni la fin @critique', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    A.sansDeplacementWebKit(test, browserName);
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    // En pause, pour des positions exactes.
    await A.placer(page, 6.2);
    await expect(A.horloge(page)).toHaveText('0:06');
    await A.reculer(page).click();
    await expect.poll(async () => Math.round((await A.media(page)).t * 10) / 10).toBe(1.2);
    await expect(A.horloge(page)).toHaveText('0:01');
    await A.reculer(page).click();   // 1,2 − 5 < 0 : on s'arrête au début
    await expect.poll(async () => (await A.media(page)).t).toBe(0);
    await A.avancer(page).click();
    await expect.poll(async () => (await A.media(page)).t).toBe(5);
    await expect(A.horloge(page)).toHaveText('0:05');
    await A.avancer(page).click();   // 5 + 5 > durée : on s'arrête à la fin
    await expect.poll(async () => Math.abs((await A.media(page)).t - (await A.media(page)).duree)).toBeLessThan(0.05);
    await expect(A.horloge(page)).toHaveText('0:08');
    // Recommencer : retour au début ET lecture.
    await A.recommencer(page).click();
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t).toBeLessThan(2.5);
    expect((await A.media(page)).ended).toBe(false);
  });

  test('Stop : la lecture s\'arrête ET revient au début @critique', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    A.sansDeplacementWebKit(test, browserName);
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.placer(page, 4);
    await A.lecture(page).click();
    await A.enLecture(page);
    await A.arreter(page).click();
    await A.enPause(page);
    await expect.poll(async () => (await A.media(page)).t).toBe(0);
    await expect(A.horloge(page)).toHaveText('0:00');
    await expect(A.jauge(page)).toHaveValue('0');
  });

  test('la jauge « Position dans le morceau » déplace la lecture : au milieu, au quart, puis la lecture continue de là', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    A.sansDeplacementWebKit(test, browserName);
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.jauge(page).fill('500');
    await expect.poll(async () => Math.round((await A.media(page)).t * 10) / 10).toBeCloseTo(4, 0);
    await expect(A.horloge(page)).toHaveText('0:04');
    await A.jauge(page).fill('250');
    await expect.poll(async () => (await A.media(page)).t).toBeCloseTo(2, 0);
    await expect(A.horloge(page)).toHaveText('0:02');
    await A.lecture(page).click();
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t, { message: 'la lecture reprend à partir de la position choisie' }).toBeGreaterThan(2.3);
    expect((await A.media(page)).t).toBeLessThan(6);
  });

  test('fin du morceau : le lecteur s\'arrête, le bouton redevient « Lecture » et le journal note « fin du fichier » @critique', async ({ page, ouvrirAppli, baseURL, browserName }) => {
    A.sansDeplacementWebKit(test, browserName);
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.placer(page, 7.2);
    await A.lecture(page).click();
    await expect.poll(async () => (await A.media(page)).ended, { message: 'le morceau arrive au bout' }).toBe(true);
    await A.enPause(page);
    await expect(A.horloge(page)).toHaveText('0:08');
    await expect.poll(() => A.lignesDuJournal(page, /lecteur audio : fin du fichier/)).toHaveLength(1);
    // Un nouvel appui sur Lecture repart du début.
    await A.lecture(page).click();
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t).toBeLessThan(3);
  });

  test('Espace : lecture / pause quand le lecteur a un morceau ; deux Espace de suite : arrêt et retour au début @ordinateur', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());   // le focus quitte le bouton cliqué : Espace ne lui appartient plus
    await A.espaceSimple(page);
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t).toBeGreaterThan(0.3);
    await A.espaceSimple(page);
    await A.enPause(page);
    expect((await A.media(page)).t).toBeGreaterThan(0.3);   // une pause garde la position
    await A.espaceSimple(page);
    await A.enLecture(page);
    await page.keyboard.press('Space');   // le 2e Espace d'une paire rapprochée (< 300 ms) : arrêt + retour au début
    await A.enPause(page);
    await expect.poll(async () => (await A.media(page)).t).toBe(0);
  });
});
