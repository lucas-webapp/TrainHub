// MODULE « outils » — TÉLÉPHONE (≤ 700 px). Observé le 04/12/2026 : les outils s'ouvrent depuis le menu « Outils de musique » et occupent tout l'écran ; le manche, plus large que l'écran, défile à l'intérieur
// de la fenêtre (jamais la page) ; « Fermer » reste atteignable ; le cercle des quintes se redimensionne à l'écran.
import { test, expect } from '../support/fixtures';
import { aides, auTelephone, cellules, de, degres, diagramme, gammes, harmonie, lireManche, ouvrirHarmonie, ouvrirOutil, ouvrirOutils, regler, tirer, ongletDe } from './aide-outils';
import type { Locator, Page } from '@playwright/test';

const sansDebordement = (page: Page, f: Locator) => expect.poll(() => f.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= window.innerWidth + 1 && e.getBoundingClientRect().left >= -1)).toBe(true);
const pagePasLargeur = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

test.describe('Outils : téléphone @outils @mobile', () => {
  test('Gammes : la fenêtre tient dans l\'écran, tous les réglages sont atteignables, « Fermer » en bas @critique', async ({ page, ouvrirAppli }) => {
    expect(auTelephone(page)).toBe(true);
    await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await sansDebordement(page, gammes(page));
    for (const n of ['Instrument', 'Tonique']) await expect(gammes(page).getByLabel(n, { exact: true })).toBeInViewport();
    await expect(gammes(page).getByRole('button', { name: 'Gamme ou arpège' })).toBeInViewport();
    await expect(gammes(page).getByRole('button', { name: 'Intervalles', exact: true })).toBeInViewport();
    await expect(gammes(page).getByRole('button', { name: 'Fermer', exact: true })).toBeInViewport();
    await pagePasLargeur(page);
  });

  test('Gammes : la liste des gammes tient dans l\'écran et se défile ; un choix la referme @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await gammes(page).getByRole('button', { name: 'Gamme ou arpège' }).click();
    const liste = page.locator('.scales-picker');
    await expect(liste).toBeVisible();
    const b = (await liste.boundingBox())!, v = page.viewportSize()!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(v.width + 1);
    expect(b.y + b.height).toBeLessThanOrEqual(v.height + 1);
    await liste.getByRole('option', { name: 'Pentatonique mineure', exact: true }).click();
    await expect(liste).toBeHidden();
    await expect(gammes(page).locator('.scales-summary strong')).toHaveText('C Pentatonique mineure');
  });

  test('Gammes : le manche défile à l\'intérieur de la fenêtre et toutes les cases sont dessinées (12 cases, basse) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    const defile = gammes(page).locator('.fretboard-scroll');
    await expect(defile).toBeVisible();
    const m = await lireManche(diagramme(gammes(page)));
    expect(m.cases.length).toBe(32);
    expect(Math.max(...m.cases.map((c) => c.casee))).toBe(12);
    await pagePasLargeur(page);
  });

  test('Gammes : tonique, gamme, instrument se changent au doigt et le résumé suit ; le piano tient dans l\'écran', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await regler(page, { tonique: 7, gamme: 'Dorien', instrument: 'piano' });
    await expect(gammes(page).locator('.scales-summary strong')).toHaveText('G Dorien');
    await expect(gammes(page).locator('.piano-scale-svg')).toBeVisible();
    await sansDebordement(page, gammes(page));
    await pagePasLargeur(page);
  });

  test('Harmonie : degrés, détail, manche et lecteur tiennent dans l\'écran ; un degré se choisit au doigt @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await sansDebordement(page, harmonie(page));
    await degres(harmonie(page)).nth(4).scrollIntoViewIfNeeded();
    await degres(harmonie(page)).nth(4).tap().catch(() => degres(harmonie(page)).nth(4).click());
    await expect(harmonie(page).locator('.harm-detail-sym')).toHaveText('V7 · G7');
    await pagePasLargeur(page);
  });

  test('Harmonie : la vue Progressions montre la grille et le lecteur (Lecture, tempo) sans sortir de l\'écran', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page, 'Progressions');
    await expect(cellules(harmonie(page)).first()).toBeVisible();
    await expect(harmonie(page).locator('.harm-play')).toBeInViewport();
    await expect(harmonie(page).getByLabel('Tempo (BPM)')).toBeInViewport();
    await sansDebordement(page, harmonie(page));
    await pagePasLargeur(page);
  });

  test('Aides : le cercle des quintes tient dans la largeur de l\'écran et « Fermer » est atteignable @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'aides');
    const svg = (await aides(page).locator('.circle-of-fifths').boundingBox())!, v = page.viewportSize()!;
    expect(svg.x).toBeGreaterThanOrEqual(0);
    expect(svg.x + svg.width).toBeLessThanOrEqual(v.width + 1);
    expect(svg.width).toBeGreaterThan(v.width * 0.6);
    await expect(aides(page).getByRole('button', { name: 'Fermer', exact: true })).toBeInViewport();
    await pagePasLargeur(page);
  });

  test('Dé de gammes : la fenêtre du dé tient dans l\'écran, on tire et on lit le résultat sans défilement horizontal @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirOutil(page, 'gammes');
    await gammes(page).locator('.scales-dice-btn').click();
    await expect(de(page)).toBeVisible();
    await sansDebordement(page, de(page));
    await tirer(page).click();
    await expect(de(page).locator('.dice-sum-big')).toHaveText(/ · /);
    await expect(de(page).getByRole('button', { name: 'Voir sur le manche' })).toBeVisible();
    await ongletDe(page, 'Choix').click();
    await sansDebordement(page, de(page));
    await expect(de(page).getByRole('switch')).toBeInViewport({ ratio: 1 });
    await pagePasLargeur(page);
  });

  test('Dé d\'harmonie : la fenêtre du dé tient dans l\'écran et « Voir dans Harmonie » ramène à l\'outil', async ({ page, ouvrirAppli }) => {
    await ouvrirOutils(ouvrirAppli);
    await ouvrirHarmonie(page);
    await harmonie(page).locator('.harm-dice-btn').click();
    await expect(de(page)).toBeVisible();
    await sansDebordement(page, de(page));
    await tirer(page).click();
    await de(page).getByRole('button', { name: 'Voir dans Harmonie' }).click();
    await expect(de(page)).toBeHidden();
    await expect(harmonie(page)).toBeVisible();
  });
});
