// MODULE « statistiques » — ORDRE DES ONGLETS : à la souris, un onglet (Vue d'ensemble, Répartition, Exercices) se glisse à une autre place ; l'ordre est gardé sur l'appareil et suit à la réouverture.
// Observé en boîte noire (playwright-cli, 26/11/2026). Le glisser est réservé à la souris (pas au téléphone : l'appui long sert aux menus).
import { test, expect } from '../support/fixtures';
import { glisser } from '../bibliotheque/aide-bibliotheque';
import { ouvrirSessions } from '../session/aide-session';
import { ecran, ilYa, ongletStats, ouvrirPage, ouvrirStats } from './aide-statistiques';

const ordre = (page: any) => ecran(page).getByRole('tab').allTextContents();

test.describe('Statistiques : ordre des onglets @statistiques @ordinateur', () => {
  test('glisser « Exercices » avant « Vue d\'ensemble » change l\'ordre ; l\'onglet actif ne change pas ; l\'ordre survit à la réouverture et au rechargement', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
    await ouvrirPage(page);
    expect(await ordre(page)).toEqual(['Vue d\'ensemble', 'Répartition', 'Exercices']);
    await glisser(page, ongletStats(page, 'Exercices'), ongletStats(page, 'Vue d\'ensemble'), 'haut');
    await expect.poll(() => ordre(page)).toEqual(['Exercices', 'Vue d\'ensemble', 'Répartition']);
    await expect(ongletStats(page, 'Vue d\'ensemble')).toHaveAttribute('aria-selected', 'true');   // le glisser n'a pas changé d'onglet
    await ouvrirSessions(page);
    await expect(ecran(page)).toHaveCount(0);
    await ouvrirPage(page);
    expect(await ordre(page)).toEqual(['Exercices', 'Vue d\'ensemble', 'Répartition']);
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await ouvrirPage(page);
    expect(await ordre(page)).toEqual(['Exercices', 'Vue d\'ensemble', 'Répartition']);
  });

  test('un simple clic sur un onglet l\'ouvre sans le déplacer', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
    await ouvrirPage(page);
    await ongletStats(page, 'Répartition').click();
    await expect(ongletStats(page, 'Répartition')).toHaveAttribute('aria-selected', 'true');
    expect(await ordre(page)).toEqual(['Vue d\'ensemble', 'Répartition', 'Exercices']);
  });
});
