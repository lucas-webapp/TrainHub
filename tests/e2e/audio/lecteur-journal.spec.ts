// MODULE « audio » — LECTEUR : le journal du son (`trainhub.audioLog.v1`, aussi lu par Paramètres › Métronome › Dépannage › « Journal du son »). Observé en boîte noire (13/12/2026) : chaque événement du lecteur y laisse une ligne
// « lecteur audio : lecture — « nom » link, joue@0.0/8.0 … », « pause demandée (geste) » ou « pause SANS geste de l'utilisateur (système, casque, touche média ?) » selon qu'un geste a eu lieu dans les 1,5 s qui précèdent,
// « fin du fichier », « ERREUR 4 … ». Le journal est écrit avec un léger retard : toujours lu dans un `expect.poll`. C'est ce journal que l'utilisateur colle pour signaler « plus de son » : il doit rester juste.
import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import * as A from './aide-audio';

/** Attend que plus aucun geste de l'utilisateur n'ait eu lieu depuis 1,7 s (le journal compte « geste » jusqu'à 1,5 s). Se règle sur l'horloge de la page : pas de pause fixe. */
async function sansGesteDepuis(page: Page) {
  await page.evaluate(() => { (window as any).__repos = performance.now(); });
  await page.waitForFunction(() => performance.now() - (window as any).__repos > 1700);
}

test.describe('Audio : journal du son du lecteur @audio', () => {
  test('lecture, pause au clic, reprise : une ligne par événement, avec le nom, le type, la position et la durée @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.lecture(page).click();
    await A.enLecture(page);
    await expect.poll(() => A.lignesDuJournal(page, /lecteur audio : lecture — « Backing » link, joue@/)).toHaveLength(1);
    const ligne = (await A.lignesDuJournal(page, /lecteur audio : lecture —/))[0];
    expect(ligne).toMatch(/^\d\d-\d\d \d\d:\d\d:\d\d\.\d{3} /);
    expect(ligne).toMatch(/joue@[\d.]+\/8 s, état \d\/\d/);   // position / durée, puis readyState / networkState de l'élément
    await A.lecture(page).click();
    await A.enPause(page);
    await expect.poll(() => A.lignesDuJournal(page, /lecteur audio : pause demandée \(geste\) — « Backing »/)).toHaveLength(1);
    await A.lecture(page).click();
    await A.enLecture(page);
    await expect.poll(() => A.lignesDuJournal(page, /lecteur audio : lecture —/)).toHaveLength(2);
    expect(await A.lignesDuJournal(page, /pause SANS geste/)).toHaveLength(0);
  });

  test('une pause venue d\'ailleurs (système, casque, touche média) est signalée « SANS geste de l\'utilisateur » @critique', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.lecture(page).click();
    await A.enLecture(page);
    await sansGesteDepuis(page);
    await page.evaluate(() => (document.querySelector('.audio-host audio') as HTMLAudioElement).pause());   // ce que fait le système quand une touche média ou un casque coupe le son
    await A.enPause(page);
    await expect.poll(() => A.lignesDuJournal(page, /lecteur audio : pause SANS geste de l'utilisateur \(système, casque, touche média \?\) — « Backing »/)).toHaveLength(1);
    expect(await A.lignesDuJournal(page, /pause demandée \(geste\)/)).toHaveLength(0);
  });

  test('un lien illisible laisse une ligne « ERREUR » au journal', async ({ page, ouvrirAppli, baseURL }) => {
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!, [{ nom: 'Absent', url: new URL('/__sons__/absent.mp3', baseURL!).href }], { sansAttente: true });
    await expect.poll(() => A.lignesDuJournal(page, /lecteur audio : ERREUR \d.* — « Absent » link/)).toHaveLength(1);
    await expect(A.erreur(page)).toContainText('Lien illisible');
  });

  test('« Journal du son » (Paramètres › Métronome › Dépannage) montre les lignes du lecteur', async ({ page, ouvrirAppli, baseURL }) => {
    await page.addInitScript(() => {   // le presse-papiers réel varie selon le navigateur : on le fait refuser, l'appli montre alors le journal dans une boîte
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refusé')) }, configurable: true });
      const ancien = document.execCommand?.bind(document);
      if (ancien) document.execCommand = (c: string, ...r: any[]) => (c === 'copy' ? false : (ancien as any)(c, ...r));
    });
    await A.ouvrirLecteurAvecLiens(page, ouvrirAppli, baseURL!);
    await A.lecture(page).click();
    await A.enLecture(page);
    await A.lecture(page).click();
    await A.enPause(page);
    await expect.poll(() => A.lignesDuJournal(page, /pause demandée/)).toHaveLength(1);
    await A.fermer(page).click();
    await page.getByRole('button', { name: 'Paramètres' }).click();
    await page.getByRole('tab', { name: 'Métronome' }).click();
    await page.getByRole('button', { name: /^Journal du son/ }).click();
    const boite = page.getByRole('dialog', { name: 'Journal du son' });
    await expect(boite).toBeVisible();
    const lignes = boite.getByRole('listitem');
    await expect(lignes.filter({ hasText: /lecteur audio : lecture — « Backing »/ })).toHaveCount(1);
    await expect(lignes.filter({ hasText: /lecteur audio : pause demandée \(geste\) — « Backing »/ })).toHaveCount(1);
  });
});
