// MODULE « robustesse » — DEUX ONGLETS OUVERTS EN MÊME TEMPS (même navigateur, même profil : un second `page` du même contexte, donc la même mémoire locale). Observé en boîte noire (17/12/2026) :
// CONNECTÉ, les deux onglets passent par le cloud : une modification de l'un arrive dans l'autre sans rechargement et le cloud, l'onglet A et l'onglet B finissent identiques ;
// SANS COMPTE, rien ne relie les onglets : l'appli ne réagit pas aux changements de la mémoire locale faits par l'autre onglet et le dernier à enregistrer remplace tout par SON état de la page (RO-02).
import { test, expect, adresse, document, exercicesDe, titresLocaux } from '../synchro/aide-synchro';
import { ajouterExercice, titresVue } from '../bibliotheque/aide-bibliotheque';
import { surveillerErreurs, attendreSynchro, connecter } from './aide-robustesse';

test.describe.configure({ timeout: 90_000 });
const ouvrirSecondOnglet = async (page: any, connecte: boolean) => {
  const b = await page.context().newPage();
  await b.goto('/index.html');
  await expect(b.locator('#folder-container')).toBeAttached();
  if (connecte) { await expect(b.locator('#account-info')).toBeVisible({ timeout: 15_000 }); await attendreSynchro(b); }
  return b;
};

test.describe('Robustesse : deux onglets @robustesse', () => {
  test('connecté : ce que fait un onglet arrive dans l\'autre sans rechargement, dans les deux sens ; le cloud et les deux onglets finissent identiques @critique', async ({ page, ouvrirAppli }, testInfo) => {
    const erreursA = surveillerErreurs(page);
    await ouvrirAppli({ exercices: [{ titre: 'Alpha' }] });
    const uid = await connecter(page, adresse(testInfo.project.name, 'e2e-deux-onglets'));
    const b = await ouvrirSecondOnglet(page, true);
    const erreursB = surveillerErreurs(b);
    expect(await titresVue(b)).toEqual(['Alpha']);

    await ajouterExercice(page, 'Ajout de A');
    await attendreSynchro(page);
    await expect.poll(() => titresVue(b), { message: 'B reçoit l\'ajout de A', timeout: 25_000 }).toEqual(['Alpha', 'Ajout de A']);
    await ajouterExercice(b, 'Ajout de B');
    await attendreSynchro(b);
    await expect.poll(() => titresVue(page), { message: 'A reçoit l\'ajout de B', timeout: 25_000 }).toEqual(['Alpha', 'Ajout de A', 'Ajout de B']);

    const attendus = ['Alpha', 'Ajout de A', 'Ajout de B'];
    await expect.poll(async () => exercicesDe(await document(uid, 'trainhub')).map((e) => e.title)).toEqual(attendus);
    expect(await titresLocaux(page)).toEqual(attendus);
    expect(await titresLocaux(b)).toEqual(attendus);
    expect(erreursA.liste.concat(erreursB.liste)).toEqual([]);
  });

  test('sans compte : un onglet ouvert après coup lit l\'état enregistré par le premier ; rechargé, il montre la dernière version', async ({ page, ouvrirAppli }) => {
    await ouvrirAppli({ accueil: 'jamais', exercices: [{ titre: 'Alpha' }] });
    await ajouterExercice(page, 'Avant B');
    await expect.poll(() => titresLocaux(page)).toEqual(['Alpha', 'Avant B']);
    const b = await ouvrirSecondOnglet(page, false);
    expect(await titresVue(b)).toEqual(['Alpha', 'Avant B']);
    await ajouterExercice(page, 'Après B');
    await expect.poll(() => titresLocaux(page)).toEqual(['Alpha', 'Avant B', 'Après B']);
    await b.reload();
    await expect(b.locator('#folder-container')).toBeAttached();
    expect(await titresVue(b)).toEqual(['Alpha', 'Avant B', 'Après B']);
  });

  test('sans compte : un onglet ne doit pas effacer ce que l\'autre vient d\'enregistrer', async ({ page, ouvrirAppli }) => {
    test.fail(true, 'RO-02 : sans compte, l\'onglet B (ouvert avant l\'ajout fait dans A) enregistre SON état de page entier et efface l\'ajout de A, sans prévenir ; aucun rechargement sur changement de la mémoire locale');
    await ouvrirAppli({ accueil: 'jamais', exercices: [{ titre: 'Alpha' }] });
    const b = await ouvrirSecondOnglet(page, false);
    await ajouterExercice(page, 'Ajout de A');
    await expect.poll(() => titresLocaux(page)).toEqual(['Alpha', 'Ajout de A']);
    await ajouterExercice(b, 'Ajout de B');
    await expect.poll(() => titresLocaux(b)).toContain('Ajout de B');
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    expect(await titresLocaux(page)).toEqual(['Alpha', 'Ajout de A', 'Ajout de B']);
  });
});
