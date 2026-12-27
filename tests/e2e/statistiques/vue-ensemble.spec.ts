// MODULE « statistiques » — ONGLET « VUE D'ENSEMBLE » : chiffres clés, périodes, comparaison avec la période d'avant, « à retenir », début des statistiques. Horloge figée au jeudi 26/11/2026 10:00.
// Le temps de pratique est en grand (avec ses moyennes par jour et par semaine) ; à côté « Jours pratiqués » (n / jours de la période), « Séances » (durée moyenne), « Temps prévu tenu » (sessions guidées).
// Sur un jour : temps, séances, exercices ; sur 3 jours, « Jours pratiqués » en plus. Sous les tuiles, « Comparé à … » (mois et années : le même laps du mois / de l'année d'avant ; jours : la veille…) ou
// « … : pas de comparaison possible ». Tout se compte en jours CIVILS. Les jours d'avant la première séance (ou d'avant la date choisie dans les réglages) ne comptent pas.
import { test, expect } from '../support/fixtures';
import { aRetenir, choisirPeriode, contenu, debutStats, ouvrirReglages, sousTuile, titresCartes, filtre, triExercices, deltaTuile, ilYa, jourPrecis, noms, ouvrirPage, ouvrirStats, reglagesStats, valeurTuile, tuile, ecran, ongletStats } from './aide-statistiques';

const dix = (quand: string) => ({ quand, pas: [{ ex: 'Gamme majeure', min: 10 }] });
/** Sept séances de 10 min, à 0, 1, 3, 8, 20, 40 et 100 jours d'écart. */
const SEPT = [dix(ilYa(0, '08:00')), dix(ilYa(1)), dix(ilYa(3)), dix(ilYa(8)), dix(ilYa(20)), dix(ilYa(40)), dix(ilYa(100))];

test.describe('Statistiques : vue d\'ensemble, chiffres clés par période @statistiques', () => {
  // [période, séances, temps, jours pratiqués, essentiel]
  const PERIODES: Array<[string, number, string, string | null, boolean]> = [
    ['Aujourd\'hui', 1, '10 min', null, true],
    ['Hier', 1, '10 min', null, false],
    ['3 derniers jours', 2, '20 min', '2 / 3', false],
    ['7 derniers jours', 3, '30 min', '3 / 7', false],
    ['28 derniers jours', 5, '50 min', '5 / 28', true],
    ['90 derniers jours', 6, '1 h 00', '6 / 90', false],
    ['Ce mois', 5, '50 min', '5 / 26', true],
    ['Mois dernier', 1, '10 min', null, false],
    ['Cette année', 7, '1 h 10', '7 / 101', false],
    ['Année dernière', 0, '0 min', null, false],
    ['Tout', 7, '1 h 10', '7 / 101', true],
  ];
  for (const [libelle, seances, temps, jours, essentiel] of PERIODES) {
    test(`période « ${libelle} » : ${seances} séance(s), ${temps}${jours ? `, ${jours} jours pratiqués` : ''}${essentiel ? ' @critique' : ''}`, async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEPT);
      await ouvrirPage(page);
      await choisirPeriode(page, libelle);
      if (seances === 0) {   // pas de rangée de zéros : une phrase, et le moyen de retrouver les séances
        await expect(contenu(page)).toContainText('Aucune séance sur cette période');
        await expect(contenu(page).locator('.st-tile')).toHaveCount(0);
        return;
      }
      await expect(valeurTuile(page, 'Séances')).toHaveText(String(seances));
      await expect(valeurTuile(page, 'Temps de pratique')).toHaveText(temps);
      if (jours) await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText(jours);
    });
  }

  test('« Mois dernier » (octobre, 31 jours) : « Jours pratiqués » compte 31 jours', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEPT);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Mois dernier');
    await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText('1 / 31');
  });

  test('le temps en grand et trois tuiles sur une longue période ; sur un jour : séances et exercices ; sur 3 jours, « Jours pratiqués » en plus @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEPT);
    await ouvrirPage(page);
    expect(await noms(page)).toEqual(['Temps de pratique', 'Jours pratiqués', 'Séances', 'Temps prévu tenu']);
    await expect(contenu(page).locator('.st-tile-hi .st-tile-l')).toHaveText('Temps de pratique');   // le seul chiffre mis en avant
    for (const jour of ['Aujourd\'hui', 'Hier', 'Un jour précis…']) {
      await choisirPeriode(page, jour);
      expect(await noms(page)).toEqual(['Temps de pratique', 'Séances', 'Exercices']);
    }
    await choisirPeriode(page, '3 derniers jours');
    expect(await noms(page)).toEqual(['Temps de pratique', 'Jours pratiqués', 'Séances', 'Exercices']);
  });

  test('sans session guidée sur la période, « Temps prévu tenu » n\'existe pas (plutôt qu\'un tiret)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(2), libre: true, pas: [{ ex: 'Gamme majeure', min: 30 }] }]);
    await ouvrirPage(page);
    expect(await noms(page)).toEqual(['Temps de pratique', 'Jours pratiqués', 'Séances']);
  });

  test('les calculs : temps, durée moyenne, moyennes par jour et par semaine, temps prévu tenu (une séance libre ne compte pas dans le prévu) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [
      { quand: ilYa(2), prevu: 20, pas: [{ ex: 'Gamme majeure', min: 30 }] },
      { quand: ilYa(5), prevu: 30, pas: [{ ex: 'Arpèges', min: 30 }] },
      { quand: ilYa(9), libre: true, pas: [{ ex: 'Croches', min: 20, sous: 'Rythme' }] },
    ]);
    await ouvrirPage(page);
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('1 h 20');
    await expect(valeurTuile(page, 'Séances')).toHaveText('3');
    await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText('3 / 10');   // le journal commence il y a 9 jours : 10 jours comptés
    await expect(sousTuile(page, 'Séances')).toHaveText('27 min en moyenne');   // 80 min / 3 séances
    await expect(sousTuile(page, 'Temps de pratique')).toHaveText('en moyenne 8 min par jour · 56 min par semaine');   // 80 min sur 10 jours
    await expect(valeurTuile(page, 'Temps prévu tenu')).toHaveText('120 %');         // 60 min faites sur 50 prévues (la séance libre est hors prévu)
  });

  test('le journal commence le jour de la première séance : « Jours pratiqués » ne compte pas les jours d\'avant', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [dix(ilYa(2)), dix(ilYa(3))]);
    await ouvrirPage(page);
    await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText('2 / 4');    // 28 jours demandés, mais seulement 4 jours depuis la première séance
  });

  test('une séance libre compte comme les autres (temps, séances, exercices)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), libre: true, pas: [{ ex: 'Gamme majeure', min: 12 }, { ex: 'Croches', min: 8, sous: 'Rythme' }] }]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Hier');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('20 min');
    await expect(valeurTuile(page, 'Séances')).toHaveText('1');
    await expect(valeurTuile(page, 'Exercices')).toHaveText('2');
    await expect(contenu(page).locator('.st-tree-sess')).toContainText('Session libre');
  });

  test.describe('comparaison avec la période d\'avant', () => {
    test('« Ce mois » : écarts en pourcentage et en nombre, comparés au mois d\'octobre à la même date @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        dix(ilYa(1)), { quand: ilYa(2), pas: [{ ex: 'Gamme majeure', min: 30 }] },                          // novembre : 40 min, 2 séances, 2 jours
        { quand: '2026-10-10 18:00', pas: [{ ex: 'Gamme majeure', min: 20 }] },                              // octobre (avant le 26 à 10 h) : 20 min
        { quand: '2026-10-28 18:00', pas: [{ ex: 'Gamme majeure', min: 99 }] },                              // octobre, APRÈS « la même date » : ne compte pas
      ]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Ce mois');
      await expect(contenu(page)).toContainText('Comparé à octobre (à la même date)');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('▲ +100 %');
      await expect(deltaTuile(page, 'Séances')).toHaveText('▲ +1');
      await expect(deltaTuile(page, 'Jours pratiqués')).toHaveText('▲ +1 j');
    });

    test('« Mois dernier » : un recul s\'écrit ▼ avec le signe moins ; comparé à septembre', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: '2026-10-10 18:00', pas: [{ ex: 'Gamme majeure', min: 20 }] },
        { quand: '2026-09-05 18:00', pas: [{ ex: 'Gamme majeure', min: 20 }] }, { quand: '2026-09-12 18:00', pas: [{ ex: 'Gamme majeure', min: 20 }] },
      ]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Mois dernier');
      await expect(contenu(page)).toContainText('Comparé à septembre');
      await expect(contenu(page)).not.toContainText('à la même date');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('▼ −50 %');
      await expect(deltaTuile(page, 'Séances')).toHaveText('▼ −1');
      await expect(deltaTuile(page, 'Jours pratiqués')).toHaveText('▼ −1 j');
    });

    test('« Cette année » : comparée à l\'année d\'avant à la même date', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [dix(ilYa(5)), dix(ilYa(6)), { quand: '2025-03-10 18:00', pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Cette année');
      await expect(contenu(page)).toContainText('Comparé à 2025 (à la même date)');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('▲ +100 %');
      await choisirPeriode(page, 'Année dernière');
      await expect(contenu(page)).toContainText('Aucune séance en 2024 : pas de comparaison possible.');
    });

    test('« Hier » : comparé à avant-hier ; mêmes durées = « stable »', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [dix(ilYa(1)), dix(ilYa(2))]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Hier');
      await expect(contenu(page)).toContainText('Comparé à avant-hier');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('＝ stable');
      await expect(deltaTuile(page, 'Séances')).toHaveText('＝ stable');
    });

    test('« Aujourd\'hui » : comparé à hier À LA MÊME HEURE (la séance d\'hier au soir ne compte pas) @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [dix(ilYa(0, '08:00')), dix(ilYa(1, '18:00'))]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Aujourd\'hui');
      await expect(contenu(page)).toContainText('Aucune séance hier à la même heure : pas de comparaison possible.');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveCount(0);
    });

    test('« Aujourd\'hui » avec une séance d\'hier avant 10 h : « Comparé à hier (à la même heure) »', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(0, '08:00'), pas: [{ ex: 'Gamme majeure', min: 30 }] }, dix(ilYa(1, '07:30'))]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Aujourd\'hui');
      await expect(contenu(page)).toContainText('Comparé à hier (à la même heure)');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('▲ +200 %');
    });

    test('« 3 derniers jours » : comparé aux 3 jours d\'avant, et la phrase est correcte', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [dix(ilYa(1)), dix(ilYa(4))]);
      await ouvrirPage(page);
      await choisirPeriode(page, '3 derniers jours');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('＝ stable');   // la comparaison existe bien : seul le libellé est faux
      await expect(contenu(page).locator('.st-compare')).toHaveText(/^Comparé aux 3 jours d'avant$/);
    });

    test('« Un jour précis » : comparé à la veille', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [dix(ilYa(3)), { quand: ilYa(4), pas: [{ ex: 'Gamme majeure', min: 40 }] }]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Un jour précis…');
      await jourPrecis(page).fill('2026-11-23');
      await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('10 min');
      await expect(contenu(page)).toContainText('Comparé à la veille');
      await expect(deltaTuile(page, 'Temps de pratique')).toHaveText('▼ −75 %');
    });

    test('périodes en jours glissants (7, 28, 90, Tout) : pas de comparaison', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEPT);
      await ouvrirPage(page);
      for (const p of ['7 derniers jours', '28 derniers jours', '90 derniers jours', 'Tout']) {
        await choisirPeriode(page, p);
        await expect(contenu(page).locator('.st-compare')).toHaveCount(0);
        await expect(contenu(page).locator('.st-tile-d')).toHaveCount(0);
      }
    });
  });

  test.describe('un jour précis', () => {
    test('le champ date n\'apparaît que pour « Un jour précis… » ; il propose aujourd\'hui et refuse l\'avenir', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEPT);
      await ouvrirPage(page);
      await expect(jourPrecis(page)).toBeHidden();
      await choisirPeriode(page, 'Un jour précis…');
      await expect(jourPrecis(page)).toBeVisible();
      await expect(jourPrecis(page)).toHaveValue('2026-11-26');
      await expect(jourPrecis(page)).toHaveAttribute('max', '2026-11-26');
      await choisirPeriode(page, '7 derniers jours');
      await expect(jourPrecis(page)).toBeHidden();
    });

    test('choisir un jour affiche ses séances seulement ; un jour sans séance le dit @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(3, '07:15'), nom: 'Matin', pas: [{ ex: 'Gamme majeure', min: 10 }] },
        { quand: ilYa(3, '21:00'), nom: 'Soir', pas: [{ ex: 'Croches', min: 15, sous: 'Rythme' }] },
        dix(ilYa(2)),
      ]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Un jour précis…');
      await jourPrecis(page).fill('2026-11-23');
      await expect(valeurTuile(page, 'Séances')).toHaveText('2');
      await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('25 min');
      await expect(valeurTuile(page, 'Exercices')).toHaveText('2');
      await expect(sousTuile(page, 'Séances')).toHaveText('13 min en moyenne');
      await expect(contenu(page).locator('.st-tree-sess .gs-stat-l')).toHaveText(['21:00 · Soir', '07:15 · Matin']);   // la plus récente d'abord
      await jourPrecis(page).fill('2026-11-20');
      await expect(contenu(page)).toContainText('Aucune séance sur cette période');
      await expect(contenu(page).getByRole('button', { name: '＋ Ajouter une séance faite ce jour-là' })).toBeVisible();   // un oubli se rattrape ici
    });
  });

  test.describe('réglage « Compter à partir du »', () => {
    const SEANCES = [dix(ilYa(20)), dix(ilYa(10)), dix(ilYa(2))];

    test('le champ propose le jour de la première séance', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEANCES);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await expect(debutStats(page)).toHaveValue('2026-11-06');
      await expect(ecran(page).getByRole('button', { name: 'Automatique' })).toHaveCount(0);
    });

    test('choisir une date exclut les séances d\'avant (et les jours d\'avant) ; « Automatique » revient au premier jour @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEANCES);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await expect(valeurTuile(page, 'Séances')).toHaveText('3');
      await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText('3 / 21');
      await debutStats(page).fill('2026-11-20');
      await expect(valeurTuile(page, 'Séances')).toHaveText('1');
      await expect(valeurTuile(page, 'Jours pratiqués')).toHaveText('1 / 7');
      await expect(debutStats(page)).toHaveValue('2026-11-20');
      expect((await reglagesStats(page)).since).toBe('2026-11-20');
      await ecran(page).getByRole('button', { name: 'Automatique' }).click();
      await expect(valeurTuile(page, 'Séances')).toHaveText('3');
      await expect(debutStats(page)).toHaveValue('2026-11-06');
      await expect(ecran(page).getByRole('button', { name: 'Automatique' })).toHaveCount(0);
      expect((await reglagesStats(page)).since).toBe('');
    });

    test('la date choisie est gardée avec les données : elle survit au rechargement', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEANCES);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await debutStats(page).fill('2026-11-20');
      await expect(valeurTuile(page, 'Séances')).toHaveText('1');
      await page.reload();
      await expect(page.locator('#folder-container')).toBeAttached();
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await expect(debutStats(page)).toHaveValue('2026-11-20');
      await expect(valeurTuile(page, 'Séances')).toHaveText('1');
    });

    test('le champ n\'accepte pas une date dans le futur (maximum = aujourd\'hui)', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, SEANCES);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await expect(debutStats(page)).toHaveAttribute('max', '2026-11-26');
    });

    test('elle vaut pour tous les onglets : les exercices d\'avant la date disparaissent de « Exercices »', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(20), pas: [{ ex: 'Arpèges', min: 10 }] }, { quand: ilYa(2), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await debutStats(page).fill('2026-11-20');
      await ongletStats(page, 'Exercices').click();
      await expect(contenu(page).locator('.st-ex-name').filter({ hasText: /^Gamme majeure/ })).toBeVisible();
      await expect(contenu(page).locator('.st-ex-name').filter({ hasText: /^Arpèges/ })).toHaveCount(0);
    });
  });

  test('les réglages sont repliés au départ et le bouton ⚙ les replie', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEPT);
    await ouvrirPage(page);
    await expect(ecran(page).locator('.st-settings')).toBeHidden();
    await ouvrirReglages(page);
    await ecran(page).getByRole('button', { name: 'Réglages des statistiques' }).click();
    await expect(ecran(page).locator('.st-settings')).toBeHidden();
  });

  test.describe('« à retenir »', () => {
    const DONNEES = () => [
      ...[80, 85, 95].map((bpm, i) => ({ quand: ilYa(9 - 2 * i, '07:00'), pas: [{ ex: 'Gamme majeure', min: 6, bpm }] })),
      ...[100, 120, 90].map((bpm, i) => ({ quand: ilYa(8 - 2 * i, '07:00'), pas: [{ ex: 'Arpèges', min: 9, bpm }] })),
    ];

    test('le plus travaillé, la plus belle progression, ce qui est à surveiller @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES());
      await ouvrirPage(page);
      expect(await aRetenir(page)).toEqual(['Le plus travaillé | Arpèges | ', 'Plus belle progression | Gamme majeure | +15 BPM', 'À surveiller | 1 exercice | tempo en recul']);
    });

    test('chaque carte mène à son détail : Répartition, Exercices triés par progression, Exercices « À surveiller » @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES());
      await ouvrirPage(page);
      const carteH = (nom: string) => contenu(page).getByRole('button', { name: new RegExp(`^${nom}`) });
      await carteH('Le plus travaillé').click();
      await expect(ongletStats(page, 'Répartition')).toHaveAttribute('aria-selected', 'true');
      await ongletStats(page, 'Vue d\'ensemble').click();
      await carteH('Plus belle progression').click();
      await expect(ongletStats(page, 'Exercices')).toHaveAttribute('aria-selected', 'true');
      await expect(triExercices(page)).toHaveValue('gain');
      expect(await titresCartes(page)).toEqual(['Gamme majeure', 'Arpèges']);
      await ongletStats(page, 'Vue d\'ensemble').click();
      await carteH('À surveiller').click();
      await expect(filtre(page, 'À surveiller')).toHaveClass(/active/);
      expect(await titresCartes(page)).toEqual(['Arpèges']);
    });

    test('rien à retenir (un seul exercice, sans progression) : aucune carte', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [dix(ilYa(2))]);
      await ouvrirPage(page);
      await expect(valeurTuile(page, 'Séances')).toHaveText('1');
      await expect(contenu(page).locator('.st-hl')).toHaveCount(0);
    });
  });

  test('changer d\'onglet puis revenir garde la période choisie', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, SEPT);
    await ouvrirPage(page);
    await choisirPeriode(page, '7 derniers jours');
    await ongletStats(page, 'Répartition').click();
    await ongletStats(page, 'Vue d\'ensemble').click();
    await expect(ecran(page).getByRole('combobox', { name: 'Période' })).toHaveValue('7');
    await expect(valeurTuile(page, 'Séances')).toHaveText('3');
    await expect(tuile(page, 'Séances')).toBeVisible();
  });
});
