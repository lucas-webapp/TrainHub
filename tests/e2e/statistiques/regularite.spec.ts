// MODULE « statistiques » — VUE D'ENSEMBLE : carte de régularité (une case par jour, lundi en haut ; du début du journal à aujourd'hui, 13 semaines au moins, 53 au plus) et « Sessions guidées : réel et prévu ».
// Horloge figée au jeudi 26/11/2026 10:00. Les cases d'avant le premier jour du journal sont grisées ; toucher une case ouvre les séances de ce jour, corrigeables (v311).
import { test, expect } from '../support/fixtures';
import { choisirPeriode, contenu, debutStats, detailJour, ilYa, infobulle, lignesBloc, ouvrirPage, ouvrirReglages, ouvrirStats, section } from './aide-statistiques';

const cases = (page: any) => contenu(page).locator('svg.st-heat rect.st-cell');

test.describe('Statistiques : régularité et sessions guidées @statistiques', () => {
  test.describe('carte de régularité', () => {
    test('au départ treize semaines de cases jusqu\'à aujourd\'hui, repères « lun mer ven » et mois @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await expect(section(page, 'Régularité')).toBeVisible();
      await expect(contenu(page).locator('svg.st-heat')).toHaveAttribute('aria-label', 'Jours pratiqués, semaine par semaine');
      await expect(cases(page)).toHaveCount(88);   // du lundi 31/08 au jeudi 26/11/2026 inclus : 12 semaines pleines et 4 jours
      await expect(section(page, 'Régularité').locator('svg.st-yaxis text.st-axis')).toHaveText(['lun', 'mer', 'ven']);
      expect(await contenu(page).locator('svg.st-heat text.st-axis').allTextContents()).toEqual(['sept.', 'oct.', 'nov.']);
      await expect(contenu(page).locator('rect.st-today')).toHaveCount(1);
    });

    test('la carte grandit avec le journal, jusqu\'à un an (53 semaines) ; les semaines récentes sont en vue', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }, { quand: ilYa(700), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await expect(cases(page)).toHaveCount(368);   // du lundi 24/11/2025 au jeudi 26/11/2026 inclus
      expect(await contenu(page).locator('svg.st-heat text.st-axis').allTextContents()).toEqual(expect.arrayContaining(['janv.', 'mars', 'juin', 'sept.', 'nov.', 'déc.']));
      const c = contenu(page).locator('.st-scroller:has(svg.st-heat)');
      await expect.poll(() => c.evaluate((e) => e.scrollLeft + e.clientWidth >= e.scrollWidth - 2)).toBe(true);
    });

    test('une case par jour pratiqué, plus foncée quand le jour est plus chargé ; info-bulle « jour mois année : durée » @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(0, '08:00'), pas: [{ ex: 'Gamme majeure', min: 10 }] },
        { quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 25 }] },
        { quand: ilYa(2), pas: [{ ex: 'Gamme majeure', min: 12 }] },
        { quand: ilYa(3), pas: [{ ex: 'Gamme majeure', min: 4 }] },
        { quand: ilYa(4), pas: [{ ex: 'Gamme majeure', min: 4 }] },
      ]);
      await ouvrirPage(page);
      const pleines = await contenu(page).locator('svg.st-heat rect.st-cell').evaluateAll((els) => els
        .filter((e) => !/st-lv0|st-na/.test(e.getAttribute('class')!))
        .map((e) => `${e.getAttribute('data-tip')}|${(e.getAttribute('class')!.match(/st-lv(\d)/) || [])[1]}`));
      expect(pleines).toEqual(['22 nov. 2026 : 4 min|1', '23 nov. 2026 : 4 min|1', '24 nov. 2026 : 12 min|2', '25 nov. 2026 : 25 min|4', '26 nov. 2026 : 10 min|2']);
      // 25 min = le maximum : niveau 4 ; 12 min → ⌈12/25×4⌉ = 2 ; 4 min → 1
      await expect(contenu(page).locator('rect.st-today')).toHaveAttribute('class', /st-lv2/);
    });

    test('un jour sans pratique dit « rien » ; les jours d\'avant le journal sont grisés et sans info-bulle de durée', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(3), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await expect(contenu(page).locator('rect.st-na')).toHaveCount(84);   // du 31/08 au 22/11/2026 : avant le premier jour compté
      await expect(cases(page).first()).toHaveClass(/st-na/);
      expect(await infobulle(cases(page).nth(86))).toBe('25 nov. 2026 : rien');
      expect(await infobulle(cases(page).first())).toBeNull();
    });

    test('la date de début des statistiques grise aussi les jours d\'avant', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(10), pas: [{ ex: 'Gamme majeure', min: 10 }] }, { quand: ilYa(2), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await debutStats(page).fill('2026-11-20');
      await expect(contenu(page).locator('rect.st-na')).toHaveCount(81);   // jusqu'au 19/11 inclus
      await expect(contenu(page).locator('rect.st-cell:not(.st-na):not(.st-lv0)')).toHaveCount(1);
    });

    test('la carte ne change pas avec la période choisie (absente sur les périodes courtes : jours et 3 jours)', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await choisirPeriode(page, '7 derniers jours');
      await expect(cases(page)).toHaveCount(88);
      await choisirPeriode(page, '3 derniers jours');
      await expect(contenu(page).locator('svg.st-heat')).toHaveCount(0);
      await choisirPeriode(page, 'Hier');
      await expect(contenu(page).locator('svg.st-heat')).toHaveCount(0);
      await choisirPeriode(page, 'Aujourd\'hui');
      await expect(contenu(page).locator('svg.st-heat')).toHaveCount(0);
    });

    test('toucher une case ouvre les séances de ce jour ; la retoucher ou ✕ referme @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(9, '18:00'), nom: 'Routine', pas: [{ ex: 'Gamme majeure', min: 10, bpm: [80, 90] }, { ex: 'Croches', min: 5, sous: 'Rythme' }] }, { quand: ilYa(30), pas: [{ ex: 'Arpèges', min: 8 }] }]);
      await ouvrirPage(page);
      await expect(detailJour(page)).toBeHidden();
      const jour = contenu(page).locator('rect[data-day="2026-11-17"]');
      await jour.click();
      await expect(detailJour(page).locator('.st-pick-head strong')).toHaveText('Mardi 17 novembre 2026');
      expect(await lignesBloc(detailJour(page).locator('.gs-stat-block').first())).toEqual(['18:00 · Routine | 15 min', 'Gamme majeure | 10 min · 80 → 90 BPM', 'Croches | 5 min']);
      await expect(jour).toHaveClass(/st-cell-sel/);
      await jour.click();
      await expect(detailJour(page)).toBeHidden();
      await jour.click();
      await detailJour(page).getByRole('button', { name: 'Fermer le détail' }).click();
      await expect(detailJour(page)).toBeHidden();
      await expect(jour).not.toHaveClass(/st-cell-sel/);
    });

    test('un jour vide propose d\'ajouter une séance faite ce jour-là, à cette date', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(9), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await contenu(page).locator('rect[data-day="2026-11-20"]').click();
      await expect(detailJour(page).locator('.st-pick-sum')).toHaveText('Aucune séance');
      await detailJour(page).getByRole('button', { name: '＋ Ajouter une séance faite ce jour-là' }).click();
      await expect(page.locator('.gs-save-run-panel:visible input[type=date]')).toHaveValue('2026-11-20');
    });

    test('au clavier : les flèches passent d\'un jour à l\'autre et ouvrent son détail', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(9), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await contenu(page).locator('.st-scroller:has(svg.st-heat)').focus();
      await page.keyboard.press('ArrowLeft');   // la première flèche choisit aujourd'hui
      await expect(detailJour(page).locator('.st-pick-head strong')).toHaveText('Jeudi 26 novembre 2026');
      await page.keyboard.press('ArrowLeft');   // une semaine plus tôt
      await expect(detailJour(page).locator('.st-pick-head strong')).toHaveText('Jeudi 19 novembre 2026');
      await page.keyboard.press('ArrowUp');     // la veille
      await expect(detailJour(page).locator('.st-pick-head strong')).toHaveText('Mercredi 18 novembre 2026');
    });
  });

  test.describe('réel contre prévu', () => {
    test('chaque séance prévue : date, nom, durée réelle / prévue et pourcentage ; la plus récente d\'abord ; barre et repère à la même échelle @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(1), prevu: 10, nom: 'Hier soir', pas: [{ ex: 'Gamme majeure', min: 15 }] },
        { quand: ilYa(3), prevu: 20, nom: 'Matin', pas: [{ ex: 'Gamme majeure', min: 10 }] },
        { quand: ilYa(5), libre: true, pas: [{ ex: 'Arpèges', min: 30 }] },
      ]);
      await ouvrirPage(page);
      const lignes = contenu(page).locator('.st-pair');
      await expect(lignes).toHaveCount(2);                                // la séance libre n'a pas de prévu : absente
      await expect(lignes.nth(0).locator('.st-pair-l')).toHaveText('25/11 · Hier soir');
      await expect(lignes.nth(0).locator('.st-pair-r')).toHaveText('15 min / 10 min · 150 %');
      await expect(lignes.nth(1).locator('.st-pair-l')).toHaveText('23/11 · Matin');
      await expect(lignes.nth(1).locator('.st-pair-r')).toHaveText('10 min / 20 min · 50 %');
      const forme = (n: number) => lignes.nth(n).evaluate((e) => [(e.querySelector('.st-pair-real') as HTMLElement).style.width, (e.querySelector('.st-pair-plan') as HTMLElement).style.left]);
      expect(await forme(0)).toEqual(['75%', '50%']);   // échelle : 20 min, la plus grande valeur ; 15 min faites, repère à 10
      expect(await forme(1)).toEqual(['50%', '100%']);
      await expect(contenu(page).locator('.gs-stat-title').filter({ hasText: /^Sessions guidées : réel et prévu/ }).locator('.st-legend')).toHaveText(/réel.*prévu/);
    });

    test('seulement les dix dernières séances prévues', async ({ page, ouvrirAppli }) => {
      const S = Array.from({ length: 12 }, (_, i) => ({ quand: ilYa(i + 1), prevu: 10, pas: [{ ex: 'Gamme majeure', min: 10 }] }));
      await ouvrirStats(page, ouvrirAppli, S);
      await ouvrirPage(page);
      await choisirPeriode(page, '90 derniers jours');
      const lignes = contenu(page).locator('.st-pair .st-pair-l');
      await expect(lignes).toHaveCount(10);
      await expect(lignes.first()).toHaveText('25/11 · Routine');
      await expect(lignes.last()).toHaveText('16/11 · Routine');
    });

    test('la barre « réel » est proportionnelle à la plus grande valeur (réelle ou prévue)', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(1), prevu: 10, pas: [{ ex: 'Gamme majeure', min: 40 }] },
        { quand: ilYa(2), prevu: 20, pas: [{ ex: 'Gamme majeure', min: 10 }] },
      ]);
      await ouvrirPage(page);
      const largeurs = await contenu(page).locator('.st-pair-real').evaluateAll((els) => els.map((e) => (e as HTMLElement).style.width));
      expect(largeurs).toEqual(['100%', '25%']);
    });

    test('aujourd\'hui : seule la séance du jour apparaît ; sans séance prévue la carte n\'existe pas', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(0, '08:00'), libre: true, pas: [{ ex: 'Gamme majeure', min: 10 }] },
        { quand: ilYa(1), prevu: 10, pas: [{ ex: 'Gamme majeure', min: 10 }] },
      ]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Aujourd\'hui');
      await expect(contenu(page).locator('.st-tree-sess')).toHaveCount(1);
      await expect(contenu(page).locator('.st-pair')).toHaveCount(0);
      await choisirPeriode(page, 'Hier');
      await expect(contenu(page).locator('.st-pair')).toHaveCount(1);
    });
  });
});
