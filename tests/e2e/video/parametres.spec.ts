// MODULE « video » — PARAMÈTRES › VIDÉOS : « Barres de réglage » (interrupteur), « Volume de départ » (Automatique, 10 à 100 %) et « Journal des vidéos » (copie, ou boîte avec les dernières lignes si la copie est refusée).
// Réglages propres à l'appareil (localStorage), retenus après rechargement.
import { test, expect } from '../support/fixtures';
import * as V from './aide-video';

const volume = (page: import('@playwright/test').Page) => page.locator('.settings-field, .settings-row').filter({ hasText: 'Volume de départ' }).locator('select, [role=combobox], button').first();

test.describe('Vidéo : Paramètres › Vidéos @video', () => {
  const UA_BUREAU = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
  test('l\'onglet « Vidéos » propose les barres, le volume de départ et le journal @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatFiche(['Gamme']) });
    await V.ouvrirReglagesVideos(page);
    await expect(page.getByText('Lecteur YouTube', { exact: true })).toBeVisible();
    await expect(page.getByText('Barres de réglage', { exact: true })).toBeVisible();
    await expect(page.getByText('Temps, volume et vitesse sous la vidéo')).toBeVisible();
    await expect(page.getByText('Volume de départ', { exact: true })).toBeVisible();
    await expect(page.locator('.settings-action').filter({ hasText: 'Journal des vidéos' })).toBeVisible();
    await expect(V.interrupteurBarres(page)).toHaveAttribute('aria-checked', 'true');
  });

  test('l\'interrupteur « Barres de réglage » (Paramètres) retire / remet les barres des vidéos déjà affichées et se retient @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await expect(V.barreTemps(V.carte(page))).toBeVisible();
    await V.ouvrirReglagesVideos(page);
    await V.interrupteurBarres(page).click();
    await expect(V.interrupteurBarres(page)).toHaveAttribute('aria-checked', 'false');
    expect(await V.reglage(page, 'trainhub.ytBars.v1')).toBe('0');
    await page.getByRole('button', { name: 'Fermer' }).last().click();
    await expect(V.carte(page)).toHaveClass(/gs-yt-bars-off/);
    await expect(V.barreTemps(V.carte(page))).toBeHidden();
  });

  test('« Volume de départ » : Automatique par défaut, 10 % à 100 % par pas de 10, retenu dans trainhub.ytStartVolume.v1 (effacé sur « Automatique »)', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatFiche(['Gamme']) });
    await V.ouvrirReglagesVideos(page);
    const champ = page.locator('select').filter({ has: page.locator('option', { hasText: 'Automatique (volume de YouTube)' }) });
    await expect(champ).toHaveValue('auto');
    await expect(champ.locator('option')).toHaveText(['Automatique (volume de YouTube)', '10 %', '20 %', '30 %', '40 %', '50 %', '60 %', '70 %', '80 %', '90 %', '100 %']);
    await champ.selectOption('40');
    expect(await V.reglage(page, 'trainhub.ytStartVolume.v1')).toBe('40');
    await champ.selectOption('auto');
    expect(await V.reglage(page, 'trainhub.ytStartVolume.v1')).toBeNull();
    void volume;
  });

  test('le volume de départ choisi est appliqué aux vidéos ouvertes ensuite (une seule commande ; hors Apple, où le volume est celui de l\'appareil)', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript((ua) => Object.defineProperty(navigator, 'userAgent', { get: () => ua }), UA_BUREAU);
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatAvecVideos(V.WATCH()) });
    await V.ouvrirReglagesVideos(page);
    await page.locator('select').filter({ has: page.locator('option', { hasText: 'Automatique (volume de YouTube)' }) }).selectOption('20');
    await page.getByRole('button', { name: 'Fermer' }).last().click();
    await V.ouvrirTechnique(page);
    await V.onglet(V.fiche(page, 'Gamme'), 'Vidéos').click();
    await V.lecteurPret(page);
    await expect.poll(async () => (await V.joueur(page))!.volume).toBe(20);
    expect(await V.nombreAppels(page, 'setVolume')).toBe(1);
  });

  test('un volume de départ enregistré hors liste (35) est affiché au pas de 10 le plus proche', async ({ page, ouvrirAppli, baseURL }) => {
    await V.fauxYouTube(page, baseURL!);
    await ouvrirAppli({ etat: V.etatFiche(['Gamme']), reglages: { 'trainhub.ytStartVolume.v1': '35' } });
    await V.ouvrirReglagesVideos(page);
    await expect(page.locator('select').filter({ has: page.locator('option', { hasText: 'Automatique (volume de YouTube)' }) })).toHaveValue('40');
  });

  test('« Journal des vidéos » copie le journal dans le presse-papiers et le dit (nombre de lignes) @critique', async ({ page, ouvrirAppli, baseURL, context }) => {
    await page.addInitScript(() => { (window as any).__copie = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { (window as any).__copie = t; return Promise.resolve(); } }, configurable: true }); });
    const f = await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.cadre(V.carte(page)).locator('#pp').click();
    await V.attendreJournal(page, /YouTube : lecture/);
    void f; void context;
    await V.ouvrirReglagesVideos(page);
    await page.locator('.settings-action').filter({ hasText: 'Journal des vidéos' }).click();
    await expect(page.getByText(/^Journal des vidéos copié \(\d+ lignes?\)\.$/)).toBeVisible();
    const copie = await page.evaluate(() => (window as any).__copie as string);
    expect(copie.split('\n')[0]).toMatch(/^TrainHub v\d+ — journal des vidéos$/);   // v299 : la version de l'appli en tête
    expect(copie).toMatch(/\| YouTube : lecture/);
  });

  test('presse-papiers refusé : le journal s\'affiche dans une boîte (dernières lignes)', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refusé')) }, configurable: true }); });
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!);
    await V.lecteurPret(page);
    await V.cadre(V.carte(page)).locator('#pp').click();
    await V.attendreJournal(page, /YouTube : lecture/);
    await V.ouvrirReglagesVideos(page);
    await page.locator('.settings-action').filter({ hasText: 'Journal des vidéos' }).click();
    const boite = page.getByRole('dialog', { name: 'Journal des vidéos' });
    await expect(boite).toBeVisible();
    await expect(boite).toContainText('Copie impossible depuis ici. Dernières lignes :');
    await expect(boite.getByRole('listitem').filter({ hasText: 'YouTube : lecture' })).toHaveCount(1);
  });

  test('le journal est conservé sur l\'appareil (rechargement) et limité à 80 lignes', async ({ page, ouvrirAppli, baseURL }) => {
    const anciennes = Array.from({ length: 79 }, (_, i) => `12-01 10:00:00.${String(i).padStart(3, '0')} visible | ancienne ${i}`);
    await V.ouvrirFicheVideo(page, ouvrirAppli, baseURL!, [V.WATCH()], {}, { 'trainhub.videoLog.v1': JSON.stringify(anciennes) });
    await V.lecteurPret(page);
    await V.cadre(V.carte(page)).locator('#pp').click();
    await V.forcerEtat(page, V.ID, 2); await V.forcerEtat(page, V.ID, 1);
    await expect.poll(async () => (await V.journalVideos(page)).length).toBe(80);
    const j = await V.journalVideos(page);
    expect(j[0]).toContain('ancienne ');   // les plus anciennes lignes sont écartées, les plus récentes gardées
    expect(j.some((l) => /ancienne 0$/.test(l))).toBe(false);
    expect(j.filter((l) => /ancienne/.test(l)).length).toBeLessThan(79);
    expect(j.at(-1)).toMatch(/YouTube : lecture$/);
    await page.reload();
    expect((await V.journalVideos(page)).length).toBe(80);
  });
});
