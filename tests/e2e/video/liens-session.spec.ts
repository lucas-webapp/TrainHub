// MODULE « video » — OUVRIR PLUSIEURS LIENS d'une session (écran « Liens et pièces jointes », bouton de la barre d'outils du déroulé). Observé en boîte noire (13/12/2026) : chaque lien de chaque exercice est une case (cochée au départ) ;
// « Ouvrir la sélection » ouvre un onglet par lien COCHÉ, dans l'ordre de l'écran (exercice par exercice), le premier tout de suite puis un de plus toutes les 250 ms ; si le navigateur bloque l'ouverture, un message le dit
// (« N lien(s) bloqué(s) par le navigateur : autorisez les pop-ups… »). Les sites ne sont pas joints : `repondreAuxSites` répond à leur place.
import { test, expect } from '../support/fixtures';
import type { Page } from '@playwright/test';
import * as V from './aide-video';
import { repondreAuxSites } from '../fiche/aide-fiche';

const SITE = 'https://exemple.fr/a';
const EXOS = [
  { titre: 'Gamme', liens: [{ label: 'Tuto', url: V.WATCH() }, { label: 'Site', url: SITE }] },
  { titre: 'Arpèges', liens: [{ label: 'Démo', url: V.WATCH('zyxwvutsrq') }] },
];
async function ecran(page: Page) {
  await page.getByRole('button', { name: 'Liens et pièces jointes de toute la session' }).click();
  await expect(page.getByText('Liens et pièces jointes', { exact: true })).toBeVisible();
}
const cases = (page: Page) => page.locator('.gs-links-item');
const ouvrir = (page: Page) => page.getByRole('button', { name: 'Ouvrir la sélection' });

test.describe('Vidéo : ouvrir plusieurs liens d\'une session @video', () => {
  test('l\'écran liste les liens de tous les exercices, groupés par exercice, tous cochés au départ @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, EXOS);
    await ecran(page);
    await expect(page.locator('.gs-links-group-title')).toHaveText(['Gamme', 'Arpèges']);
    await expect(cases(page)).toHaveText(['Tuto', 'Site', 'Démo']);
    for (const c of await cases(page).all()) await expect(c.locator('input')).toBeChecked();
    await page.getByRole('button', { name: '← Retour au guidage' }).click();
    await expect(V.chrono(page)).toBeVisible();
  });

  test('« Ouvrir la sélection » ouvre un onglet par lien coché, dans l\'ordre de l\'écran (YouTube compris) @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await repondreAuxSites(page);
    await V.lancerSeance(page, ouvrirAppli, baseURL!, EXOS);
    await ecran(page);
    const ouverts: Page[] = [];
    page.context().on('page', (p) => ouverts.push(p));
    await ouvrir(page).click();
    await expect.poll(() => ouverts.length).toBe(3);
    await expect.poll(() => ouverts.map((p) => p.url())).toEqual([V.WATCH(), SITE, V.WATCH('zyxwvutsrq')]);
  });

  test('une case décochée n\'est pas ouverte', async ({ page, ouvrirAppli, baseURL }) => {
    await repondreAuxSites(page);
    await V.lancerSeance(page, ouvrirAppli, baseURL!, EXOS);
    await ecran(page);
    await cases(page).nth(0).locator('input').uncheck();
    const ouverts: Page[] = [];
    page.context().on('page', (p) => ouverts.push(p));
    await ouvrir(page).click();
    await expect.poll(() => ouverts.length).toBe(2);
    await expect.poll(() => ouverts.map((p) => p.url())).toEqual([SITE, V.WATCH('zyxwvutsrq')]);
  });

  test('les cases décochées sont gardées en revenant sur l\'écran', async ({ page, ouvrirAppli, baseURL }) => {
    await V.lancerSeance(page, ouvrirAppli, baseURL!, EXOS);
    await ecran(page);
    await cases(page).nth(1).locator('input').uncheck();
    await page.getByRole('button', { name: '← Retour au guidage' }).click();
    await ecran(page);
    await expect(cases(page).nth(1).locator('input')).not.toBeChecked();
    await expect(cases(page).nth(0).locator('input')).toBeChecked();
  });

  test('si le navigateur bloque les ouvertures, un message compte les liens bloqués', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { window.open = () => null; });
    await V.lancerSeance(page, ouvrirAppli, baseURL!, EXOS);
    await ecran(page);
    await ouvrir(page).click();
    await expect(page.getByText(/3 liens bloqués par le navigateur : autorisez les pop-ups pour TrainHub/)).toBeVisible();
  });

  test('un seul lien bloqué : le message est au singulier', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { window.open = () => null; });
    await V.lancerSeance(page, ouvrirAppli, baseURL!, [{ titre: 'Gamme', liens: [{ label: 'Tuto', url: V.WATCH() }] }, { titre: 'Rythme' }]);
    await ecran(page);
    await ouvrir(page).click();
    await expect(page.getByText(/^1 lien bloqué par le navigateur/)).toBeVisible();
  });

  test('dans la fiche, un clic sur la puce d\'un lien YouTube ouvre bien la vidéo dans un nouvel onglet, sans toucher au lecteur', async ({ page, ouvrirAppli, baseURL }) => {
    await repondreAuxSites(page);
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    const [onglet] = await Promise.all([page.waitForEvent('popup'), f.getByRole('link', { name: 'YouTube' }).first().click()]);
    await expect.poll(() => onglet.url()).toBe(V.WATCH());
    expect(await V.appels(page)).toEqual([]);
  });
});
