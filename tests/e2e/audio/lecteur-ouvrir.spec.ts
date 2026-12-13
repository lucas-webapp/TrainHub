// MODULE « audio » — LECTEUR : ouvrir, fermer, épingler. Observé en boîte noire (13/12/2026) : le bouton « Lecteur audio » de la barre du haut ouvre une fenêtre flottante (non modale) ; vide, elle dit « Aucun morceau… » ;
// un clic sur un fichier audio joint ou sur un lien vers un son l'ouvre sur un onglet « aperçu » et lance la lecture ; la punaise l'épingle en barre en bas de l'écran SANS couper le son (un seul élément <audio>) ;
// ✕ arrête la lecture et retire l'élément. On vérifie l'état (bouton, horloge, élément <audio> et appels espionnés), jamais le son.
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

test.describe('Audio : ouvrir, fermer, épingler le lecteur @audio', () => {
  test('le bouton « Lecteur audio » ouvre une fenêtre vide qui l\'explique ; ✕ la ferme @critique @smoke', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatFiche(['Gamme']) });
    await expect(A.boite(page)).toHaveCount(0);
    await A.boutonLecteur(page).click();
    await expect(A.flottant(page)).toBeVisible();
    await expect(A.titreLecteur(page)).toHaveText('Lecteur audio');
    await expect(A.boite(page)).toContainText('Aucun morceau. Clic droit sur un fichier audio ou un lien › « Ajouter à la liste de lecture ».');
    await expect(A.boutonLecteur(page)).toHaveClass(/\bactive\b/);
    await A.fermer(page).click();
    await expect(A.boite(page)).toHaveCount(0);
    await expect(A.boutonLecteur(page)).not.toHaveClass(/\bactive\b/);
    expect(await A.surLeFichier(page)).toBe(0);
  });

  test('un lien vers un son, cliqué dans la fiche, s\'ouvre dans le lecteur sur un onglet « aperçu » et se lance @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.espionnerSon(page);
    await A.servirLesSons(page);
    await ouvrirAppli({ accueil: 'jamais', etat: A.etatAvecLiens(baseURL!, [{ nom: 'Backing' }]) });
    await A.ouvrirTechnique(page);
    const f = A.fiche(page, 'Gamme');
    await A.ouvrirOnglet(f, 'Liens et fichiers');
    await f.getByRole('link', { name: /^Backing/ }).click();
    await expect(A.flottant(page)).toBeVisible();
    await expect(A.titreLecteur(page)).toHaveText('Backing');
    await expect(A.tousOnglets(page)).toHaveCount(1);   // (un seul morceau : la barre d'onglets reste masquée)
    await expect(A.ongletActif(page)).toHaveClass(/\bpreview\b/);
    await A.attendreChargement(page, A.DUREE_PISTE);
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t, { message: 'la lecture avance' }).toBeGreaterThan(0.3);
    expect(await A.evenements(page, 'play')).not.toHaveLength(0);
    expect((await A.media(page)).src).toBe(new URL('/tests/playwright/media/backing_test.mp3', baseURL!).href);
  });

  test('un fichier audio joint : un clic sur sa puce l\'ouvre et le lance ; le bouton « Écouter » de l\'en-tête rouvre le lecteur fermé @critique', async ({ page, ouvrirAppli, browserName }) => {
    A.sansBlobIndexedDB(test, browserName);
    const f = await A.ouvrirLecteurAvecFichier(page, ouvrirAppli);
    await expect(A.titreLecteur(page)).toHaveText('backing_test.mp3');
    await expect(A.duree(page)).toHaveText('0:08');
    await expect(A.ongletActif(page)).toHaveClass(/\bpreview\b/);
    await A.enLecture(page);
    await expect.poll(async () => (await A.media(page)).t).toBeGreaterThan(0.3);
    await A.fermer(page).click();
    await expect(A.boite(page)).toHaveCount(0);
    await f.locator('.exercise-row').getByRole('button', { name: 'Écouter : backing_test.mp3' }).click();
    await expect(A.flottant(page)).toBeVisible();
    await expect(A.titreLecteur(page)).toHaveText('backing_test.mp3');
    await A.enLecture(page);
  });

  test('✕ « Fermer le lecteur » arrête la lecture et retire l\'élément audio ; rien ne rejoue ensuite', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.lecture(page).click();
    await A.enLecture(page);
    const avant = (await A.evenements(page, 'pause')).length;
    await A.fermer(page).click();
    await expect(A.boite(page)).toHaveCount(0);
    expect(await A.surLeFichier(page)).toBe(0);
    expect((await A.evenements(page, 'pause')).length).toBeGreaterThan(avant);
    // La liste fixe est gardée : on rouvre le lecteur, le morceau est là, À L'ARRÊT.
    await A.boutonLecteur(page).click();
    await expect(A.titreLecteur(page)).toHaveText('Backing');
    await A.attendreChargement(page);
    await A.enPause(page);
    expect((await A.media(page)).t).toBeLessThan(0.5);
  });

  test('la punaise épingle le lecteur en barre en bas de l\'écran sans couper le son, le même <audio> continue ; la détacher le remet en fenêtre @critique @ordinateur', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Backing', fichier: 'long_11min.mp3' }]);
    await A.lecture(page).click();
    await A.enLecture(page);
    await page.evaluate(() => { (document.querySelector('.audio-host audio') as any).__marque = 'le-meme'; });
    await expect.poll(async () => (await A.media(page)).t).toBeGreaterThan(0.3);
    const avant = (await A.media(page)).t;
    await expect(A.punaise(page)).toHaveAttribute('aria-pressed', 'false');
    await A.punaise(page).click();
    await expect(A.barre(page)).toBeVisible();
    await expect(A.flottant(page)).toHaveCount(0);
    await expect(page.locator('html')).toHaveClass(/audio-docked/);
    await expect(A.punaise(page)).toHaveAttribute('aria-pressed', 'true');
    expect(await A.memoire(page, 'trainhub.audioMode')).toBe('dock');
    // En bas de l'écran, sur toute la largeur utile, et la page lui garde sa place.
    const r = (await A.barre(page).boundingBox())!;
    const vue = page.viewportSize()!;
    expect(Math.round(r.y + r.height)).toBe(vue.height);
    expect(r.width).toBeGreaterThan(vue.width * 0.5);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--audio-dock-h'))).toBe(`${Math.round(r.height)}px`);
    // Le son n'a pas bougé : même élément, toujours en lecture, la position avance.
    expect(await page.evaluate(() => (document.querySelector('.audio-host audio') as any).__marque)).toBe('le-meme');
    expect(await A.surLeFichier(page)).toBe(1);
    await expect.poll(async () => (await A.media(page)).t).toBeGreaterThan(avant);
    expect((await A.media(page)).paused).toBe(false);
    // Détacher.
    await A.punaise(page).click();
    await expect(A.flottant(page)).toBeVisible();
    await expect(A.barre(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/audio-docked/);
    expect(await A.memoire(page, 'trainhub.audioMode')).toBe('float');
    expect(await page.evaluate(() => (document.querySelector('.audio-host audio') as any).__marque)).toBe('le-meme');
    expect((await A.media(page)).paused).toBe(false);
    expect(await A.surLeFichier(page)).toBe(1);
  });

  test('le choix « épinglé » est retenu : après rechargement, le bouton « Lecteur audio » rouvre la barre @ordinateur', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Backing' }], { reglages: { 'trainhub.audioMode': 'dock' } });
    await expect(A.barre(page)).toBeVisible();
    await A.fermer(page).click();
    await expect(A.barre(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/audio-docked/);
    await page.reload();
    await A.boutonLecteur(page).click();
    await expect(A.barre(page)).toBeVisible();
    await expect(A.titreLecteur(page)).toHaveText('Backing');
  });

  test('la liste retenue : après fermeture et rechargement, les onglets fixes sont retrouvés', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Un' }, { nom: 'Deux', fichier: 'orig_apres.mp3' }], { reglages: {} });
    await expect(A.onglets(page)).toHaveCount(2);
    await expect(A.ongletActif(page)).toContainText('Un');
    await A.fermer(page).click();
    await page.reload();
    await A.boutonLecteur(page).click();
    await expect(A.onglets(page)).toHaveCount(2);
    await expect(A.onglets(page).nth(0)).toContainText('Un');
    await expect(A.onglets(page).nth(1)).toContainText('Deux');
    await expect(A.onglets(page).first()).not.toHaveClass(/\bpreview\b/);
  });
});
