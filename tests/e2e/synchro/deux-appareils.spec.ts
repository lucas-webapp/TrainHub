// MODULE « synchro » — DEUX APPAREILS MODIFIÉS CHACUN DE LEUR CÔTÉ (SY-04, v310, 27/12/2026). Avant : le document principal est écrit d'un bloc, l'un des deux appareils effaçait sans un mot ce que l'autre
// venait de faire (mesuré : 4 cas sur 4). Maintenant les changements des deux sont réunis ; le même exercice changé des deux côtés est gardé en deux versions. Le détail de la fusion : `fusion.spec.ts`.
import type { Page } from '@playwright/test';
import { test, expect, adresse, ajouterSeancePassee, attendreSynchro, attendreTitresCloud, attendreTitresLocaux, connecter, document, exercicesDe, pastille, pilule, seancesCloud, titresCloud, titresLocaux } from './aide-synchro';
import { ajouterExercice, titresVue } from '../bibliotheque/aide-bibliotheque';

test.describe.configure({ timeout: 120_000 });
const EMULATEURS = /127\.0\.0\.1:(8180|9199)\//;
/** Plus de réseau vers le cloud : les requêtes échouent, et `setOffline` coupe aussi la connexion d'écoute déjà ouverte. */
const couper = async (p: Page) => { await p.context().route(EMULATEURS, (r) => r.abort('internetdisconnected')); await p.context().setOffline(true); };
const rebrancher = async (p: Page) => { await p.context().unroute(EMULATEURS); await p.context().setOffline(false); };
/** Rouvre l'appli sans réseau vers le cloud (la page, elle, vient du serveur de test). */
const rouvrirSansCloud = async (p: Page) => { await p.context().setOffline(false); await p.reload(); };
/** Le cloud et les deux appareils ont exactement la même liste, avec ces exercices-là. */
async function pareilPartout(uid: string, a: Page, b: Page, attendus: string[]) {
  await expect.poll(async () => { const l = [await titresCloud(uid), await titresLocaux(a), await titresLocaux(b)].map((x) => JSON.stringify(x)); return new Set(l).size === 1 ? [...JSON.parse(l[0])].sort() : l; }, { timeout: 40_000, message: 'cloud, A et B identiques' }).toEqual([...attendus].sort());
  await attendreSynchro(a);
  await attendreSynchro(b);
  await expect.poll(() => titresVue(a)).toEqual(await titresVue(b));   // et c'est bien ce qui s'affiche
}

test.describe('Synchro : deux appareils modifiés chacun de leur côté @synchro', () => {
  for (const [cas, dabord] of [['l\'appareil sans réseau modifie AVANT l\'autre', 'A'], ['l\'appareil sans réseau modifie APRÈS l\'autre', 'B']] as const) {
    test(`${cas} : au retour du réseau, les deux ajouts sont partout @critique`, async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
      const email = adresse(testInfo.project.name, 'e2e-deux');
      await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
      const uid = await connecter(page, email);
      const b = await ouvrirAppareil();
      await connecter(b, email);
      await expect.poll(() => titresVue(b)).toEqual(['Alpha']);
      await couper(page);
      const surA = async () => { await ajouterExercice(page, 'Au téléphone'); await expect(pastille(page)).toHaveAttribute('data-etat', 'syncing', { timeout: 10_000 }); };
      const surB = async () => { await ajouterExercice(b, 'À l\'ordinateur'); await attendreTitresCloud(uid, ['Alpha', 'À l\'ordinateur']); };
      if (dabord === 'A') { await surA(); await surB(); } else { await surB(); await surA(); }
      expect(await titresLocaux(page)).toEqual(['Alpha', 'Au téléphone']);
      await rebrancher(page);
      await expect(page.locator('.toast').filter({ hasText: 'Les changements de tes deux appareils sont réunis.' })).toBeVisible({ timeout: 40_000 });
      await pareilPartout(uid, page, b, ['Alpha', 'Au téléphone', 'À l\'ordinateur']);
    });
  }

  test('appli rouverte sans réseau sur une version dépassée, modifiée, puis réseau : rien de ce que l\'autre a fait n\'est effacé @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const email = adresse(testInfo.project.name, 'e2e-depassee');
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, email);
    const b = await ouvrirAppareil();
    await connecter(b, email);
    await couper(page);
    await ajouterExercice(b, 'À l\'ordinateur');
    await attendreTitresCloud(uid, ['Alpha', 'À l\'ordinateur']);
    await rouvrirSansCloud(page);
    await expect(pastille(page)).toHaveAttribute('data-etat', 'error', { timeout: 20_000 });
    await ajouterExercice(page, 'Au téléphone');
    await attendreTitresLocaux(page, ['Alpha', 'Au téléphone']);
    await rebrancher(page);
    await pareilPartout(uid, page, b, ['Alpha', 'Au téléphone', 'À l\'ordinateur']);
  });

  test('changement pas envoyé, appli fermée, l\'autre modifie, appli rouverte avec le réseau : les deux sont gardés @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const email = adresse(testInfo.project.name, 'e2e-fermee');
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, email);
    const b = await ouvrirAppareil();
    await connecter(b, email);
    await expect.poll(() => titresVue(b)).toEqual(['Alpha']);
    await couper(page);
    await ajouterExercice(page, 'Au téléphone');
    await attendreTitresLocaux(page, ['Alpha', 'Au téléphone']);
    await ajouterExercice(b, 'À l\'ordinateur');
    await attendreTitresCloud(uid, ['Alpha', 'À l\'ordinateur']);
    page.on('dialog', (d) => d.accept());
    await rebrancher(page);
    await page.reload();
    await expect(pilule(page)).toBeVisible({ timeout: 15_000 });
    await pareilPartout(uid, page, b, ['Alpha', 'Au téléphone', 'À l\'ordinateur']);
  });

  test('même exercice renommé des deux côtés : les deux versions sont gardées, et l\'appli le dit @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const email = adresse(testInfo.project.name, 'e2e-meme');
    await ouvrirAppli({ exercices: [{ titre: 'Riff' }, { titre: 'Autre' }] });
    const uid = await connecter(page, email);
    const b = await ouvrirAppareil();
    await connecter(b, email);
    await expect.poll(() => titresVue(b)).toEqual(['Riff', 'Autre']);
    await couper(page);
    const renommer = async (p: Page, nom: string) => { const t = p.locator('#folder-container input.exercise-title').first(); await t.fill(nom); await t.press('Enter'); };
    await renommer(page, 'Riff lent');
    await attendreTitresLocaux(page, ['Riff lent', 'Autre']);
    await renommer(b, 'Riff rapide');
    await attendreTitresCloud(uid, ['Riff rapide', 'Autre']);
    await rebrancher(page);
    await expect(page.locator('.toast').filter({ hasText: 'Les deux versions sont gardées.' })).toBeVisible({ timeout: 40_000 });
    await pareilPartout(uid, page, b, ['Riff rapide', 'Riff lent (autre version)', 'Autre']);
    expect((await titresCloud(uid)).slice(0, 2)).toEqual(['Riff rapide', 'Riff lent (autre version)']);   // côte à côte
    const ids = exercicesDe(await document(uid, 'trainhub')).map((e) => e.id);
    expect(new Set(ids).size).toBe(3);
  });

  test('le réseau revient pendant qu\'on tape : un titre en cours de saisie est gardé, le texte de « Ajouter un exercice… » aussi @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const email = adresse(testInfo.project.name, 'e2e-frappe');
    await ouvrirAppli({ exercices: [{ titre: 'Riff' }, { titre: 'Autre' }] });
    const uid = await connecter(page, email);
    const b = await ouvrirAppareil();
    await connecter(b, email);
    await expect.poll(() => titresVue(b)).toEqual(['Riff', 'Autre']);
    await couper(page);
    await ajouterExercice(page, 'Au téléphone');
    await ajouterExercice(b, 'À l\'ordinateur');
    await attendreTitresCloud(uid, ['Riff', 'Autre', 'À l\'ordinateur']);
    await page.locator('#folder-container input.exercise-title').first().fill('Riff en cours');   // ni Entrée ni clic ailleurs
    await rebrancher(page);
    await pareilPartout(uid, page, b, ['Riff en cours', 'Autre', 'Au téléphone', 'À l\'ordinateur']);

    await couper(page);
    await ajouterExercice(page, 'Encore');
    await ajouterExercice(b, 'Et là');
    await attendreTitresCloud(uid, [...await titresLocaux(b)]);
    const saisie = page.locator('#folder-container .add-exercise-row input');
    await saisie.fill('Pas fini');
    await rebrancher(page);
    await pareilPartout(uid, page, b, ['Riff en cours', 'Autre', 'Au téléphone', 'À l\'ordinateur', 'Encore', 'Et là']);
    await expect(saisie).toHaveValue('Pas fini');
    await expect(saisie).toBeFocused();
  });

  test('séances du même mois saisies des deux côtés, dont une sans réseau : le journal garde les deux @critique', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const email = adresse(testInfo.project.name, 'e2e-journal-deux');
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, email);
    const b = await ouvrirAppareil();
    await connecter(b, email);
    await expect.poll(() => titresVue(b)).toEqual(['Alpha']);
    await couper(page);
    await ajouterSeancePassee(page, { nom: 'Séance au téléphone', date: '2026-11-19', exercice: 'Alpha', minutes: 15 });
    await ajouterSeancePassee(b, { nom: 'Séance à l\'ordinateur', date: '2026-11-20', exercice: 'Alpha', minutes: 20 });
    await expect.poll(async () => (await seancesCloud(uid)).map((s: any) => s.name)).toEqual(['Séance à l\'ordinateur']);
    await rebrancher(page);
    await expect.poll(async () => (await seancesCloud(uid)).map((s: any) => s.name).sort(), { timeout: 40_000 }).toEqual(['Séance au téléphone', 'Séance à l\'ordinateur'].sort());
    await attendreSynchro(page);
  });

  test('l\'autre appareil a l\'horloge en avance : une modification faite ensuite ici n\'est pas prise pour plus ancienne', async ({ page, ouvrirAppli, ouvrirAppareil }, testInfo) => {
    const email = adresse(testInfo.project.name, 'e2e-horloge');
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, email);
    const b = await ouvrirAppareil();
    await connecter(b, email);
    await b.clock.setFixedTime(new Date(Date.now() + 30 * 60_000));   // une demi-heure d'avance
    await ajouterExercice(b, 'Horloge en avance');
    await expect.poll(() => titresLocaux(page)).toEqual(['Alpha', 'Horloge en avance']);
    await ajouterExercice(page, 'Ensuite');
    await pareilPartout(uid, page, b, ['Alpha', 'Horloge en avance', 'Ensuite']);
  });
});
