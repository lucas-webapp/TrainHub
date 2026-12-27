// MODULE « statistiques » — PÉRIODES COURTES (Aujourd'hui, Hier, 3 derniers jours, un jour précis) : la vue d'ensemble montre les séances (la plus récente d'abord) avec leurs exercices, puis la part de
// chaque chapitre, plutôt que des moyennes hebdomadaires. Horloge figée au 26/11/2026 10:00.
import { test, expect } from '../support/fixtures';
import { aller, choisirPeriode, contenu, deplierPart, ilYa, lignesBloc, partsBloc, ouvrirPage, ouvrirStats, section } from './aide-statistiques';

const DONNEES = [
  { quand: ilYa(0, '08:00'), nom: 'Matin', pas: [{ ex: 'Gamme majeure', min: 10 }, { ex: 'Blues en la', min: 20, chap: 'Improvisation' }] },
  { quand: ilYa(1, '18:00'), nom: 'Routine', pas: [{ ex: 'Gamme majeure', min: 10 }, { ex: 'Croches', min: 5, sous: 'Rythme' }] },
  { quand: ilYa(1, '20:00'), nom: 'Soir', pas: [{ ex: 'Croches', min: 7, sous: 'Rythme' }] },
  { quand: ilYa(2, '19:00'), pas: [{ ex: 'Gamme majeure', min: 6 }] },
];

test.describe('Statistiques : périodes courtes @statistiques', () => {
  test('« Aujourd\'hui » : la séance avec ses exercices, puis la part de chaque chapitre @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Aujourd\'hui');
    expect(await lignesBloc(section(page, 'Séances'))).toEqual(['08:00 · Matin | 30 min', 'Gamme majeure | 10 min', 'Blues en la | 20 min']);
    expect(await partsBloc(section(page, 'Par chapitre'))).toEqual(['Improvisation | 67 % · 20 min', 'Technique | 33 % · 10 min']);
    expect(await lignesBloc(await deplierPart(section(page, 'Par chapitre'), 'Improvisation'))).toEqual(['Blues en la | 20 min']);
  });

  test('« Hier » : la séance du soir passe avant ; un chapitre déplié montre ses exercices, puis ses dossiers ; un exercice fait deux fois s\'écrit « 2× » @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Hier');
    expect(await lignesBloc(section(page, 'Séances'))).toEqual(['20:00 · Soir | 7 min', 'Croches | 7 min', '18:00 · Routine | 15 min', 'Gamme majeure | 10 min', 'Croches | 5 min']);
    expect(await partsBloc(section(page, 'Par chapitre'))).toEqual(['Technique | 100 % · 22 min']);
    const detail = await deplierPart(section(page, 'Par chapitre'), 'Technique');
    expect(await lignesBloc(detail)).toEqual(['Gamme majeure | 10 min', 'Rythme | 55 % · 12 min', 'Croches | 12 min · 2×']);
    await expect(detail.locator('.st-tree-ex.st-tree-lv1')).toHaveCount(1);   // Gamme majeure : posé directement dans le chapitre
    await expect(detail.locator('.st-tree-ex.st-tree-lv2')).toHaveCount(1);   // Croches : sous « Rythme »
    await expect(detail.locator('.st-tree-sub')).toHaveCount(1);
  });

  test('« 3 derniers jours » : les séances portent leur date, les parts couvrent les trois jours, le graphique suit', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES);
    await ouvrirPage(page);
    await choisirPeriode(page, '3 derniers jours');
    expect((await lignesBloc(section(page, 'Séances'))).filter((l) => l.includes('·') && /^\d/.test(l))).toEqual(['26/11 · 08:00 · Matin | 30 min', '25/11 · 20:00 · Soir | 7 min', '25/11 · 18:00 · Routine | 15 min', '24/11 · 19:00 · Routine | 6 min']);
    expect(await partsBloc(section(page, 'Par chapitre'))).toEqual(['Technique | 66 % · 38 min', 'Improvisation | 34 % · 20 min']);   // 58 min en tout
    expect(await lignesBloc(await deplierPart(section(page, 'Par chapitre'), 'Technique'))).toEqual(['Gamme majeure | 26 min · 3×', 'Rythme | 32 % · 12 min', 'Croches | 12 min · 2×']);
    await expect(contenu(page).locator('svg.st-bars')).toHaveCount(1);
  });

  test('les exercices posés directement dans le chapitre passent avant ses sous-dossiers', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Croches', min: 30, sous: 'Rythme' }, { ex: 'Gamme majeure', min: 5 }] }]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Hier');
    expect(await lignesBloc(await deplierPart(section(page, 'Par chapitre'), 'Technique'))).toEqual(['Gamme majeure | 5 min', 'Rythme | 86 % · 30 min', 'Croches | 30 min']);
  });

  test('une séance libre est nommée « Session libre » dans la liste', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(0, '07:00'), libre: true, pas: [{ ex: 'Arpèges', min: 12 }] }]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Aujourd\'hui');
    expect(await lignesBloc(section(page, 'Séances'))).toEqual(['07:00 · Session libre | 12 min', 'Arpèges | 12 min']);
  });

  test('les autres onglets suivent la période courte : « Exercices » et « Répartition » ne montrent que ce jour-là', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Aujourd\'hui');
    await aller(page, 'Exercices');
    await expect(contenu(page).locator('.st-ex-name').filter({ hasText: /^Blues en la/ })).toBeVisible();
    await expect(contenu(page).locator('.st-ex-name').filter({ hasText: /^Croches/ })).toHaveCount(0);
    await aller(page, 'Répartition');
    expect(await lignesBloc(section(page, 'Les plus travaillés'))).toEqual(['Blues en la | 20 min · 1×', 'Gamme majeure | 10 min · 1×']);
  });

  test('un jour sans séance : message, pas de liste', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Un jour précis…');
    await page.getByLabel('Jour', { exact: true }).fill('2026-11-10');
    await expect(contenu(page)).toContainText('Aucune séance sur cette période');
    await expect(contenu(page).locator('.st-tree-sess')).toHaveCount(0);
  });
});
