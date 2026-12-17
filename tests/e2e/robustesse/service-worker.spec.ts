// MODULE « robustesse » — SERVICE WORKER (Chromium seulement : partout ailleurs `serviceWorkers: 'block'` reste la règle, voir tests/PLAN.md § 2). Observé en boîte noire (17/12/2026) : après une première visite l'appli enregistre
// `sw.js` (portée « / »), qui range les fichiers de l'appli dans un cache `trainhub-vNNN` et les 17 notes de piano dans `trainhub-piano-v1` ; dès le rechargement suivant, la page est servie par le service worker, donc ouvrable
// SANS RÉSEAU (les données, elles, viennent de la mémoire locale). Une nouvelle version du service worker s'installe en arrière-plan et prévient par une bannière « Une nouvelle version de TrainHub est prête. » (Recharger / Plus tard),
// sans recharger d'autorité ; les caches des anciennes versions sont supprimés à l'activation. Une nouvelle version est SIMULÉE ici en enregistrant `sw.js?v=…` (même contenu, autre adresse : le navigateur y voit un nouveau script).
// Aucune version codée en dur : le nom du cache se lit (`trainhub-v` + chiffres).
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { ajouterExercice, titresVue } from '../bibliotheque/aide-bibliotheque';
import { titresEnregistres } from '../donnees/aide-donnees';
import { surveillerErreurs } from './aide-robustesse';

test.use({ serviceWorkers: 'allow' });
test.describe.configure({ timeout: 90_000 });
test.beforeEach(({}, testInfo) => { test.skip(testInfo.project.name !== 'chromium', 'Service worker éprouvé sur Chromium seulement (partout ailleurs `serviceWorkers: \'block\'`).'); });

const recus = new Set(['/', '/index.html', '/style.css', '/script.js', '/compte-cloud.js', '/firebase-config.js', '/jspdf.umd.min.js', '/lamejs.iife.js', '/manifest.json']);
const NOTES = ['C2', 'Ds2', 'Fs2', 'A2', 'C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4', 'Fs4', 'A4', 'C5', 'Ds5', 'Fs5', 'A5', 'C6'].map((n) => `/audio/piano/${n}.mp3`);
const contenuDesCaches = (page: Page) => page.evaluate(async () => {
  const sortie: Record<string, string[]> = {};
  for (const nom of await caches.keys()) sortie[nom] = (await (await caches.open(nom)).keys()).map((r) => new URL(r.url).pathname);
  return sortie;
});
const noms = async (page: Page) => Object.keys(await contenuDesCaches(page)).sort();
/** Première visite, service worker actif ; puis un rechargement : la page est maintenant CONTRÔLÉE par lui. */
async function visiteEtControle(page: Page, ouvrirAppli: (o?: any) => Promise<Page>, exercices = [{ titre: 'Alpha' }]) {
  await ouvrirAppli({ accueil: 'jamais', exercices });
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state), { message: 'service worker activé' }).toBe('activated');
  await page.reload();
  await expect(page.locator('#folder-container')).toBeAttached();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { message: 'la page est contrôlée par le service worker' }).toBe(true);
}

test.describe('Robustesse : service worker @robustesse', () => {
  test('après une visite : sw.js est enregistré et actif, le cache de l\'appli et celui du piano sont remplis @critique', async ({ page, ouvrirAppli }) => {
    const erreurs = surveillerErreurs(page);
    await ouvrirAppli({ accueil: 'jamais', exercices: [{ titre: 'Alpha' }] });
    const reg = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { portee: new URL(r.scope).pathname, script: new URL(r.active!.scriptURL).pathname }; });
    expect(reg).toEqual({ portee: '/', script: '/sw.js' });
    await expect.poll(async () => (await noms(page)).length, { message: 'les deux caches sont créés' }).toBe(2);
    const noms2 = await noms(page);
    expect(noms2.filter((n) => /^trainhub-v\d+$/.test(n))).toHaveLength(1);
    expect(noms2).toContain('trainhub-piano-v1');
    const caches = await contenuDesCaches(page);
    const appli = caches[noms2.find((n) => /^trainhub-v\d+$/.test(n))!];
    expect(new Set(appli)).toEqual(new Set([...recus, '/icons/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png']));
    expect([...caches['trainhub-piano-v1']].sort()).toEqual([...NOTES].sort());
    expect(erreurs.liste).toEqual([]);
  });

  test('page contrôlée par le service worker : les fichiers de l\'appli viennent de lui, pas du serveur @critique', async ({ page, ouvrirAppli }) => {
    await visiteEtControle(page, ouvrirAppli);
    const servis: Record<string, boolean> = {};
    page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === new URL(page.url()).origin) servis[u.pathname] = r.fromServiceWorker(); });
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect.poll(() => servis['/script.js']).toBe(true);
    expect(servis['/style.css']).toBe(true);
    expect(servis['/index.html'] ?? servis['/']).toBe(true);
  });

  test('hors ligne après une visite : l\'appli se rouvre depuis le cache avec les données de l\'appareil, on y travaille, et tout est là au retour du réseau @critique', async ({ page, ouvrirAppli, context }) => {
    const erreurs = surveillerErreurs(page);
    await visiteEtControle(page, ouvrirAppli);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect(page.locator('#cloud-guard-modal')).toBeHidden();
    await expect.poll(() => titresVue(page)).toEqual(['Alpha']);
    await ajouterExercice(page, 'Ajouté hors ligne');
    await expect.poll(() => titresEnregistres(page)).toEqual(['Alpha', 'Ajouté hors ligne']);
    await page.reload();   // encore hors ligne
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await titresEnregistres(page)).toEqual(['Alpha', 'Ajouté hors ligne']);
    await context.setOffline(false);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect.poll(() => titresVue(page)).toEqual(['Alpha', 'Ajouté hors ligne']);
    expect(erreurs.liste).toEqual([]);
  });

  test('nouvelle version : la bannière prévient sans recharger ; « Plus tard » la masque, « Recharger » recharge la page @critique', async ({ page, ouvrirAppli }) => {
    await visiteEtControle(page, ouvrirAppli);
    await page.evaluate(() => { (window as any).__marqueur = 'page-avant'; });
    await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js?v=suivante'); });
    const banniere = page.locator('.update-banner');
    await expect(banniere).toBeVisible({ timeout: 20_000 });
    await expect(banniere).toContainText('Une nouvelle version de TrainHub est prête.');
    expect(await page.evaluate(() => (window as any).__marqueur)).toBe('page-avant');   // pas rechargée d'autorité
    await banniere.getByRole('button', { name: 'Plus tard' }).click();
    await expect(banniere).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__marqueur)).toBe('page-avant');

    // « Recharger » : même bannière, autre version.
    await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js?v=encore-suivante'); });
    await expect(banniere).toBeVisible({ timeout: 20_000 });
    await Promise.all([page.waitForEvent('load'), banniere.getByRole('button', { name: 'Recharger' }).click()]);
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await page.evaluate(() => (window as any).__marqueur)).toBeUndefined();
    await expect(page.locator('.update-banner')).toHaveCount(0);
  });

  test('à l\'activation d\'une nouvelle version, les caches des anciennes versions sont supprimés ; celui de la version courante et celui du piano restent', async ({ page, ouvrirAppli }) => {
    await visiteEtControle(page, ouvrirAppli);
    await expect.poll(async () => (await noms(page)).length).toBe(2);
    const avant = await noms(page);
    await page.evaluate(async () => { await caches.open('trainhub-v1'); await caches.open('trainhub-v0-ancien'); });
    expect(await noms(page)).toEqual([...avant, 'trainhub-v0-ancien', 'trainhub-v1'].sort());
    await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js?v=nettoyage'); });
    await expect(page.locator('.update-banner')).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => noms(page), { message: 'anciens caches supprimés' }).toEqual(avant);
  });
});
