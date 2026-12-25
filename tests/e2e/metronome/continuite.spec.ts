// MODULE « metronome » — CONTINUITÉ DE LA LECTURE quand on change d'affichage (v288, demande de l'utilisateur : « quand je change d'affichage (grand écran, fenêtre), le métronome se
// réinitialise. J'aimerais garder la lecture en cours sans qu'il saute »). Épingler / détacher, ouvrir Paramètres, redimensionner l'écran (volet à droite ↔ en bas ↔ téléphone, rotation),
// passer à l'écran Session guidée : la lecture continue SANS coupure — même tempo, même chrono (il ne repart pas de zéro), « Arrêter » toujours affiché, et le JOURNAL DU SON (celui que
// l'appli tient pour diagnostiquer) ne contient qu'UN « métronome lancé » et aucun « métronome arrêté » : rien n'a été arrêté puis relancé. On ne mesure pas le son lui-même.
// Rappel : une fenêtre flottante est modale (fond qui capte les clics) : fermer la fenêtre, c'est arrêter (voulu) ; on ne peut pas ouvrir un autre panneau par-dessus.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { DEJA_EPINGLE, deplierVolet, attendreImmobile, chrono, enLecture, jouer, metro, ouvrir, ouvrirAvecHorloge, etatMetro, punaise, saisirTempo, secondesChrono, valeurTempo, volet } from './aide-metronome';

/** Copie du journal du son (Paramètres › Métronome › Dépannage › « Journal du son »), via un faux presse-papiers ; referme Paramètres. */
async function lireJournal(page: Page): Promise<string[]> {
  await page.evaluate(() => { (window as any).__copie = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { (window as any).__copie = t; return Promise.resolve(); } }, configurable: true }); });
  await page.getByRole('button', { name: 'Paramètres' }).click();
  await page.clock.runFor(600);
  await page.getByRole('tab', { name: 'Métronome' }).click();
  await attendreImmobile(page.getByRole('tabpanel').filter({ hasText: 'Dépannage' }));
  await page.getByRole('button', { name: /^Journal du son/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__copie)).not.toBeNull();
  const texte = await page.evaluate(() => (window as any).__copie as string);
  await page.clock.runFor(6_000);   // le message « Journal du son copié » (horloge figée) recouvrirait « Fermer » sur téléphone : on le laisse partir
  await page.getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.clock.runFor(600);
  return texte.split('\n');
}
async function rienNArreteNiRelance(page: Page) {
  const lignes = await lireJournal(page);
  expect(lignes.filter((l) => l.includes('métronome lancé')), 'une seule mise en route').toHaveLength(1);
  expect(lignes.filter((l) => l.includes('métronome arrêté')), 'aucun arrêt').toHaveLength(0);
}
/** Le métronome joue (« Arrêter »), au tempo attendu, et son chrono vaut au moins `min` s (jamais reparti de zéro). */
async function continue_(page: Page, bpm: number, min: number) {
  await enLecture(page);
  await expect(valeurTempo(page)).toHaveText(String(bpm));
  expect(await secondesChrono(page), 'le chrono n\'est pas reparti de zéro').toBeGreaterThanOrEqual(min);
}
async function demarrer(page: Page, ouvrirAppli: any, epingle = false) {
  await ouvrirAvecHorloge(page, ouvrirAppli, { etat: etatMetro(['Gamme']), ...(epingle ? { reglages: DEJA_EPINGLE } : {}) });
  await ouvrir(page, true);
  if (epingle) await deplierVolet(page, true);
  await saisirTempo(page, 132);
  await jouer(page).click();
  await enLecture(page);
  await page.clock.runFor(4_000);
  expect(await secondesChrono(page)).toBe(4);
}

test.describe('Métronome : la lecture continue quand on change d\'affichage @metronome', () => {
  test.describe.configure({ timeout: 90_000 });   // horloge simulée + journal du son : ≈ 35 s sous WebKit, le délai habituel (45 s) est trop juste quand les 3 processus tournent
  test('épingler puis détacher en pleine lecture : même tempo, chrono continu, une seule mise en route @critique', async ({ page, ouvrirAppli }) => {
    await demarrer(page, ouvrirAppli);
    await punaise(page).click();
    await page.clock.runFor(1_000);
    await expect(volet(page)).toBeVisible();
    await deplierVolet(page, true);
    await continue_(page, 132, 5);
    await page.clock.runFor(2_000);
    await continue_(page, 132, 7);
    await punaise(page).click();
    await page.clock.runFor(1_000);
    await expect(volet(page)).toBeHidden();
    await expect(metro(page)).toBeVisible();
    await continue_(page, 132, 8);
    await page.clock.runFor(2_000);
    await continue_(page, 132, 10);
    await punaise(page).click();   // et de nouveau dans le volet : le journal se lit là (la fenêtre flottante bloque les autres boutons)
    await page.clock.runFor(1_000);
    await deplierVolet(page, true);
    await continue_(page, 132, 11);
    await rienNArreteNiRelance(page);
  });

  test('volet épinglé : ouvrir et fermer Paramètres, passer à l\'écran Session guidée, ne coupent rien @critique', async ({ page, ouvrirAppli }) => {
    await demarrer(page, ouvrirAppli, true);
    await page.getByRole('button', { name: 'Paramètres' }).click();
    await page.clock.runFor(1_000);
    await page.getByRole('button', { name: 'Fermer', exact: true }).click();
    await page.clock.runFor(1_000);
    await continue_(page, 132, 6);
    await page.getByRole('button', { name: /^Session/ }).first().click();
    await page.clock.runFor(1_500);
    await expect(volet(page)).toBeVisible();
    await continue_(page, 132, 7);
    await rienNArreteNiRelance(page);
  });

  test('volet épinglé : l\'écran change de taille (ordinateur → fenêtre étroite → téléphone → retour) : la lecture continue @ordinateur', async ({ page, ouvrirAppli }) => {
    await demarrer(page, ouvrirAppli, true);
    let attendu = 4;
    for (const [w, h] of [[900, 800], [390, 780], [780, 390], [1440, 900]]) {   // volet en bas, téléphone, téléphone couché (rotation), volet à droite
      await page.setViewportSize({ width: w, height: h });
      await page.clock.runFor(1_500);
      attendu += 1;
      await continue_(page, 132, attendu);
    }
    await rienNArreteNiRelance(page);
  });

  test('fenêtre flottante : l\'écran change de taille (rotation, redimensionnement) : la lecture continue @ordinateur', async ({ page, ouvrirAppli }) => {
    await demarrer(page, ouvrirAppli);
    let attendu = 4;
    for (const [w, h] of [[900, 800], [780, 390], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.clock.runFor(1_500);
      attendu += 1;
      await continue_(page, 132, attendu);
      await expect(metro(page)).toBeVisible();
    }
    await punaise(page).click();   // dans le volet pour lire le journal
    await page.clock.runFor(1_000);
    await rienNArreteNiRelance(page);
  });

  test('refermer la fenêtre flottante arrête bien la lecture (seul « Fermer » l\'arrête) : témoin de la règle', async ({ page, ouvrirAppli }) => {
    await demarrer(page, ouvrirAppli);
    await metro(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await page.clock.runFor(600);
    await expect(metro(page)).toBeHidden();
    await ouvrir(page, true);
    await expect(jouer(page)).toHaveText(/Jouer/);
    expect(await secondesChrono(page)).toBe(0);
  });
});
