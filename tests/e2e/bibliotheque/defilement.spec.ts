// MODULE « bibliotheque » — BI-05 (v289) : ouvrir ou fermer un exercice au bas d'une longue liste NE remonte PAS la page tout en haut. Constat (signalé par l'utilisateur) : au téléphone,
// l'appli redessine le conteneur (vidé puis reconstruit), la page devient un instant plus courte que l'écran et le navigateur ramène le défilement à 0 : on perdait la place dans la liste.
// On vérifie la position de défilement de la page ET la position de l'exercice à l'écran, à l'ouverture puis à la fermeture.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { etatBibliotheque, ouvrirChapitre } from './aide-bibliotheque';

const mesure = (page: Page, id: string) => page.evaluate((i) => {
  const e = document.querySelector(`#folder-container [data-ex-id="${i}"]`) as HTMLElement;
  return { y: Math.round(window.scrollY), haut: Math.round(e.getBoundingClientRect().top), replie: e.classList.contains('collapsed') };
}, id);

test.describe('Bibliothèque : le défilement est conservé à l\'ouverture d\'un exercice (BI-05) @bibliotheque', () => {
  test('en bas d\'une longue liste, ouvrir puis refermer le dernier exercice garde la page et l\'exercice où ils étaient @critique', async ({ ouvrirAppli }) => {
    const titres = Array.from({ length: 40 }, (_, i) => `Exo ${String(i + 1).padStart(2, '0')}`);
    const page = await ouvrirAppli({ etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: titres }] }]) });
    await ouvrirChapitre(page, 'Technique');
    const id = await page.evaluate(() => { const l = [...document.querySelectorAll('#folder-container [data-ex-id]')]; return (l[l.length - 1] as HTMLElement).dataset.exId!; });
    await page.evaluate(() => window.scrollTo(0, 1e6));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    const avant = await mesure(page, id);
    expect(avant.replie).toBe(true);
    await page.locator(`#folder-container [data-ex-id="${id}"] .exercise-row-spacer`).first().click();
    await expect(page.locator(`#folder-container [data-ex-id="${id}"]`)).not.toHaveClass(/collapsed/);
    const ouvert = await mesure(page, id);
    expect(ouvert.y, 'la page n\'est pas remontée en haut').toBeGreaterThanOrEqual(avant.y - 2);
    expect(Math.abs(ouvert.haut - avant.haut), 'l\'exercice reste à la même place à l\'écran').toBeLessThanOrEqual(3);
    // On le referme : même place.
    await page.locator(`#folder-container [data-ex-id="${id}"] .exercise-row-spacer`).first().click();
    await expect(page.locator(`#folder-container [data-ex-id="${id}"]`)).toHaveClass(/collapsed/);
    await expect.poll(async () => (await mesure(page, id)).y).toBeGreaterThan(avant.y - 160);   // la page raccourcit : la position se recale au plus bas, jamais en haut
    expect(Math.abs((await mesure(page, id)).haut - avant.haut)).toBeLessThanOrEqual(3);
  });

  test('un exercice du milieu de la liste : l\'ouvrir ne déplace pas la page ; changer de dossier, lui, repart en haut', async ({ ouvrirAppli }) => {
    const titres = Array.from({ length: 40 }, (_, i) => `Exo ${String(i + 1).padStart(2, '0')}`);
    const page = await ouvrirAppli({ etat: etatBibliotheque([{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: titres }, { nom: 'Autre', exercices: ['Zèbre'] }] }]) });
    await ouvrirChapitre(page, 'Technique');
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400);
    const milieu = await page.evaluate(() => { const l = [...document.querySelectorAll('#folder-container [data-ex-id]')] as HTMLElement[]; const v = l.find((e) => e.getBoundingClientRect().top > 150)!; return v.dataset.exId!; });
    const avant = await mesure(page, milieu);
    await page.locator(`#folder-container [data-ex-id="${milieu}"] .exercise-row-spacer`).first().click();
    await expect(page.locator(`#folder-container [data-ex-id="${milieu}"]`)).not.toHaveClass(/collapsed/);
    const apres = await mesure(page, milieu);
    expect(apres.y, 'la page ne remonte pas en haut (elle se décale au plus de la hauteur de « Tout replier », qui apparaît au-dessus de la liste)').toBeGreaterThanOrEqual(400);
    expect(apres.y).toBeLessThanOrEqual(400 + 60);
    expect(Math.abs(apres.haut - avant.haut)).toBeLessThanOrEqual(3);
    // Autre dossier : on repart en haut (comportement habituel d'une navigation).
    await ouvrirChapitre(page, 'Autre');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
});
