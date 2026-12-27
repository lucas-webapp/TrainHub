// MODULE « statistiques » — FLÈCHES ‹ › DE LA PÉRIODE (v311) : elles reculent ou avancent d'une période du même genre (jour, 3 jours, 7 / 28 / 90 jours, mois, année) ; les dates comptées sont écrites à côté.
// Une période atteinte par les flèches et absente de la liste s'y ajoute (« Septembre 2026 », « 7 jours, plus tôt »). Horloge figée au jeudi 26/11/2026 10:00.
import { test, expect } from '../support/fixtures';
import { aller, apres, avant, choisirPeriode, contenu, dates, ilYa, jourPrecis, ouvrirPage, ouvrirStats, periode, titresCartes, valeurTuile } from './aide-statistiques';

const s = (quand: string, min = 10, ex = 'Gamme majeure') => ({ quand, pas: [{ ex, min }] });
const choisie = (page: any) => periode(page).locator('option:checked');

test.describe('Statistiques : flèches de la période @statistiques', () => {
  test('mois : ‹ remonte mois par mois, › revient ; le nom et les dates suivent @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [s(ilYa(2), 10), s('2026-10-12 18:00', 20), s('2026-09-05 18:00', 30), s('2026-08-20 18:00', 5)]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Ce mois');
    await expect(dates(page)).toHaveText('1 – 26 nov. 2026');
    await expect(apres(page)).toBeDisabled();
    await avant(page).click();
    await expect(choisie(page)).toHaveText('Mois dernier');
    await expect(dates(page)).toHaveText('1 – 31 oct. 2026');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('20 min');
    await avant(page).click();
    await expect(choisie(page)).toHaveText('Septembre 2026');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('30 min');
    await expect(contenu(page)).toContainText('Comparé à août');
    await apres(page).click();
    await apres(page).click();
    await expect(choisie(page)).toHaveText('Ce mois');
    await expect(periode(page).locator('option', { hasText: 'Septembre 2026' })).toHaveCount(0);   // la ligne ajoutée ne reste pas dans la liste
    await expect(apres(page)).toBeDisabled();
  });

  test('jours : aujourd\'hui → hier → avant-hier, et retour @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [s(ilYa(0, '08:00'), 7), s(ilYa(1), 8), s(ilYa(2), 9), s(ilYa(6), 4)]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Aujourd\'hui');
    await expect(dates(page)).toHaveText(/^jeudi 26 novembre 2026$/i);
    await avant(page).click();
    await expect(choisie(page)).toHaveText('Hier');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('8 min');
    await avant(page).click();
    await expect(choisie(page)).toHaveText('Un jour précis…');
    await expect(jourPrecis(page)).toHaveValue('2026-11-24');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('9 min');
    await apres(page).click();
    await expect(jourPrecis(page)).toHaveValue('2026-11-25');
    await apres(page).click();
    await expect(jourPrecis(page)).toHaveValue('2026-11-26');
    await expect(apres(page)).toBeDisabled();
  });

  test('jours glissants : les 7 jours d\'avant, sans jour compté deux fois', async ({ page, ouvrirAppli }) => {
    // 6 jours d'écart = premier jour des « 7 derniers jours » ; 7 jours = dernier jour de la période d'avant
    await ouvrirStats(page, ouvrirAppli, [s(ilYa(0, '08:00'), 1), s(ilYa(6, '00:05'), 2), s(ilYa(7, '23:50'), 4), s(ilYa(13, '00:05'), 8), s(ilYa(14, '23:50'), 16), s(ilYa(30), 32)]);
    await ouvrirPage(page);
    await choisirPeriode(page, '7 derniers jours');
    await expect(dates(page)).toHaveText('20 – 26 nov. 2026');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('3 min');
    await avant(page).click();
    await expect(choisie(page)).toHaveText('7 jours, plus tôt');
    await expect(dates(page)).toHaveText('13 – 19 nov. 2026');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('12 min');
    await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText('2 / 7');
    await avant(page).click();
    await expect(dates(page)).toHaveText('6 – 12 nov. 2026');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('16 min');
  });

  test('années : l\'an dernier puis 2024', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [s(ilYa(2), 10), s('2025-05-12 18:00', 20), s('2024-05-05 18:00', 30)]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Cette année');
    await avant(page).click();
    await expect(choisie(page)).toHaveText('Année dernière');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('20 min');
    await avant(page).click();
    await expect(choisie(page)).toHaveText('2024');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('30 min');
    await expect(dates(page)).toHaveText('5 mai – 31 déc. 2024');   // les jours d'avant la première séance ne comptent pas
  });

  test('la flèche ‹ s\'éteint au début du journal ; « Tout » n\'a pas de flèches', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [s(ilYa(2)), s('2026-10-12 18:00')]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Ce mois');
    await avant(page).click();
    await expect(dates(page)).toHaveText('12 – 31 oct. 2026');
    await expect(avant(page)).toBeDisabled();
    await choisirPeriode(page, 'Tout');
    await expect(avant(page)).toBeDisabled();
    await expect(apres(page)).toBeDisabled();
    await expect(dates(page)).toHaveText('12 oct. – 26 nov. 2026');
  });

  test('les flèches valent pour tous les onglets', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [s(ilYa(2)), s('2026-10-12 18:00', 10, 'Arpèges'), s('2026-09-12 18:00', 10, 'Croches')]);
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await choisirPeriode(page, 'Ce mois');
    expect(await titresCartes(page)).toEqual(['Gamme majeure']);
    await avant(page).click();
    await expect.poll(() => titresCartes(page)).toEqual(['Arpèges']);
  });
});
