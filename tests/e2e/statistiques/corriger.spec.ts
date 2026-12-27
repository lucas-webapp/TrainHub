// MODULE « statistiques » — CORRIGER UNE SÉANCE DEPUIS LES STATISTIQUES (v311) : le crayon d'une séance (jour choisi, barre ou case touchée), ou le menu d'un point de tempo ou d'une barre de durée, ouvre la même
// fenêtre « Modifier la séance » que l'Historique ; enregistrée, les chiffres se refont aussitôt. Horloge figée au 26/11/2026 10:00.
import { test, expect } from '../support/fixtures';
import { aller, barres, bascule, carte, choisirPeriode, contenu, debutStats, detailBarre, entreeCarte, ilYa, infobulles, journalMois, lignesBloc, ouvrirPage, ouvrirReglages, ouvrirStats, points, section, valeurTuile } from './aide-statistiques';

const SEANCES = () => [
  { quand: ilYa(1, '18:00'), nom: 'Routine', pas: [{ ex: 'Gamme majeure', min: 10, bpm: 90 }, { ex: 'Croches', min: 5, sous: 'Rythme' }] },
  { quand: ilYa(4, '18:00'), nom: 'Matin', pas: [{ ex: 'Gamme majeure', min: 6, bpm: 80 }] },
];
const fenetreSeance = (page: any) => page.locator('.gs-save-run-panel:visible');

/** Change les minutes du n-ième exercice de la séance ouverte et enregistre (sans connexion, une confirmation prévient que la séance reste sur l'appareil). */
async function corrigerMinutes(page: any, n: number, minutes: string) {
  const champ = fenetreSeance(page).getByRole('spinbutton', { name: 'Minutes' }).nth(n);
  await champ.fill(minutes);
  await champ.press('Tab');
  await fenetreSeance(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.getByRole('button', { name: 'Enregistrer quand même' }).click();
  await expect(fenetreSeance(page)).toHaveCount(0);
}

test.describe('Statistiques : corriger une séance @statistiques', () => {
  test('le crayon d\'une séance ouvre sa correction ; annuler ne change rien', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES());
    await ouvrirPage(page);
    await choisirPeriode(page, 'Hier');
    const depart = await journalMois(page);
    await contenu(page).getByRole('button', { name: 'Corriger la séance « Routine » de 18:00' }).click();
    await expect(fenetreSeance(page)).toContainText('Modifier la séance');
    await expect(fenetreSeance(page)).toContainText('Gamme majeure');
    await fenetreSeance(page).getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(fenetreSeance(page)).toHaveCount(0);
    expect(await journalMois(page)).toEqual(depart);
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('15 min');
  });

  test('changer une durée et enregistrer : les chiffres, la liste et le journal suivent aussitôt @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES());
    await ouvrirPage(page);
    await choisirPeriode(page, 'Hier');
    await contenu(page).getByRole('button', { name: /^Corriger la séance/ }).click();
    await corrigerMinutes(page, 1, '8');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('18 min');
    expect(await lignesBloc(section(page, 'Séances'))).toEqual(['18:00 · Routine | 18 min', 'Gamme majeure | 10 min · 90 BPM', 'Croches | 8 min']);
    const r = (await journalMois(page)).find((x) => x.id === 'r0');
    expect([r.totalSec, r.steps[0].actualSec, r.steps[1].actualSec, r.steps[0].bpmMax]).toEqual([1080, 600, 480, 90]);
  });

  test('depuis une barre du graphique : le détail reste ouvert, à jour, après la correction', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES());
    await ouvrirPage(page);
    await barres(page).last().click();
    await expect(detailBarre(page).locator('.st-pick-sum')).toHaveText('15 min · 1 séance · 2 exercices');
    await detailBarre(page).getByRole('button', { name: /^Corriger la séance/ }).click();
    await corrigerMinutes(page, 1, '8');
    await expect(detailBarre(page).locator('.st-pick-sum')).toHaveText('18 min · 1 séance · 2 exercices');
    expect(await infobulles(barres(page))).toEqual(['22/11 : 6 min · 1 séance', '25/11 : 18 min · 1 séance']);
  });

  test('depuis un point de la courbe de tempo : « Corriger cette séance… » ouvre la bonne séance @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES());
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await entreeCarte(carte(page, 'Gamme majeure')).click();
    await points(carte(page, 'Gamme majeure')).first().click();
    await page.locator('.st-pt-ctx').getByRole('button', { name: 'Corriger cette séance…' }).click();
    await expect(fenetreSeance(page)).toContainText('« Matin »');
    await fenetreSeance(page).getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(points(carte(page, 'Gamme majeure'))).toHaveCount(2);
  });

  test('depuis une barre de durée : même menu, sans « Retirer ce point »', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES(), { sansObjectif: ['Gamme majeure'] });
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await bascule(page, 'Durées').click();
    await entreeCarte(carte(page, 'Gamme majeure')).click();
    await carte(page, 'Gamme majeure').locator('.st-durbar').last().click();
    const menu = page.locator('.st-pt-ctx');
    await expect(menu.locator('.ctx-title')).toHaveText('25/11/26 18:00 · 10 min');
    await expect(menu.getByRole('button')).toHaveText(['Corriger cette séance…']);
    await menu.getByRole('button', { name: 'Corriger cette séance…' }).click();
    await expect(fenetreSeance(page)).toContainText('« Routine »');
  });

  test('un jour d\'avant la première séance propose aussi d\'en ajouter une, à sa date (pas si les statistiques commencent à une date choisie)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES());
    await ouvrirPage(page);
    await choisirPeriode(page, 'Un jour précis…');
    await page.getByLabel('Jour', { exact: true }).fill('2026-11-10');
    const ajouter = contenu(page).getByRole('button', { name: '＋ Ajouter une séance faite ce jour-là' });
    await ajouter.click();
    await expect(fenetreSeance(page).locator('input[type=date]')).toHaveValue('2026-11-10');
    await fenetreSeance(page).getByRole('button', { name: 'Annuler', exact: true }).click();
    await ouvrirReglages(page);
    await debutStats(page).fill('2026-11-20');
    await expect(contenu(page)).toContainText('Aucune séance sur cette période');
    await expect(ajouter).toHaveCount(0);   // elle ne serait pas comptée
  });

  test('une séance ajoutée depuis un jour vide compte aussitôt', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEANCES());
    await ouvrirPage(page);
    await choisirPeriode(page, 'Un jour précis…');
    await page.getByLabel('Jour', { exact: true }).fill('2026-11-23');
    await contenu(page).getByRole('button', { name: '＋ Ajouter une séance faite ce jour-là' }).click();
    const saisie = fenetreSeance(page);
    await expect(saisie.locator('input[type=date]')).toHaveValue('2026-11-23');
    await saisie.locator('input[type=text]').first().fill('Oubliée');
    await saisie.getByRole('button', { name: '＋ Ajouter un exercice' }).click();
    await page.getByRole('button', { name: 'Tout déplier' }).click();
    await page.getByRole('button', { name: 'Arpèges', exact: true }).click();
    await saisie.locator('input[type=number]').first().fill('12');
    await saisie.locator('input[type=number]').first().press('Tab');
    await saisie.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.getByRole('button', { name: 'Enregistrer quand même' }).click();
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('12 min');
    expect((await lignesBloc(section(page, 'Séances')))[0]).toMatch(/· Oubliée \| 12 min$/);
  });
});
