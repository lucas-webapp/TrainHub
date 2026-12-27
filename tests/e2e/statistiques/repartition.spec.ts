// MODULE « statistiques » — ONGLET « RÉPARTITION » : anneau et lignes « Où passe ton temps », par chapitre ou par dossier (chaque ligne se déplie sur ses exercices), « Les plus travaillés », « Mes favoris »,
// « Pas travaillés sur cette période ». Le réglage « Quand un exercice change de chapitre » est derrière ⚙. Horloge figée au 26/11/2026 10:00.
import { test, expect } from '../support/fixtures';
import type { EspaceDepart } from '../bibliotheque/aide-bibliotheque';
import { aller, choisirPeriode, contenu, deplierPart, etatStats, exerciceDeplace, ilYa, infobulles, lignesBloc, ouvrirPage, ouvrirReglages, ouvrirStats, partsBloc, reglagesStats, section } from './aide-statistiques';

const ou = (page: any) => section(page, 'Où passe ton temps');
const anneau = (page: any) => ou(page).locator('svg.st-pie .st-slice');
const parDossier = (page: any) => contenu(page).getByRole('button', { name: 'Par dossier' });
const parChapitre = (page: any) => contenu(page).getByRole('button', { name: 'Par chapitre' });
const pastilles = (page: any) => ou(page).locator('.st-sp-row').evaluateAll((els: any[]) => Object.fromEntries(els.map((e) => [e.querySelector('.st-sp-n').childNodes[0].textContent, getComputedStyle(e.querySelector('.st-sw')).backgroundColor])));

test.describe('Statistiques : onglet Répartition @statistiques', () => {
  test.describe('par chapitre', () => {
    test('chaque chapitre : part du temps et durée, le plus gros d\'abord ; l\'anneau dit la même chose @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 30 }, { ex: 'Blues en la', min: 20, chap: 'Improvisation' }] }, { quand: ilYa(2), pas: [{ ex: 'Arpèges', min: 10 }] }]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await partsBloc(ou(page))).toEqual(['Technique | 67 % · 40 min', 'Improvisation | 33 % · 20 min']);
      expect(await infobulles(anneau(page))).toEqual(['Technique : 67 % · 40 min', 'Improvisation : 33 % · 20 min']);
      await expect(ou(page).locator('svg.st-pie')).toHaveAttribute('aria-label', 'Répartition du temps : Technique 67 %, Improvisation 33 %');
      await expect(ou(page).locator('.st-pie-total')).toHaveText('1 h 00');
      await expect(parChapitre(page)).toHaveAttribute('aria-pressed', 'true');
    });

    test('un seul chapitre : l\'anneau est entier', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 30 }] }]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await partsBloc(ou(page))).toEqual(['Technique | 100 % · 30 min']);
      await expect(anneau(page)).toHaveCount(1);
      const b = (await anneau(page).evaluate((e: any) => { const x = e.getBBox(); return [Math.round(x.width), Math.round(x.height)]; }));
      expect(b).toEqual([188, 188]);
    });

    test('une ligne se déplie sur ses exercices puis ses dossiers, et se replie @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 20 }, { ex: 'Croches', min: 10, sous: 'Rythme' }, { ex: 'Blues en la', min: 30, chap: 'Improvisation' }] }]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      const detail = await deplierPart(ou(page), 'Technique');
      expect(await lignesBloc(detail)).toEqual(['Gamme majeure | 20 min', 'Rythme | 33 % · 10 min', 'Croches | 10 min']);
      await ou(page).locator('.st-sp-row').filter({ hasText: 'Technique' }).click();
      await expect(detail).toHaveCount(0);
    });

    const N = (n: number): EspaceDepart[] => [{ nom: 'Basse', chapitres: Array.from({ length: n }, (_, i) => ({ nom: `Chap ${i + 1}`, exercices: [`Exo ${i + 1}`] })) }];
    const seances = (n: number) => [{ quand: ilYa(1), pas: Array.from({ length: n }, (_, i) => ({ ex: `Exo ${i + 1}`, min: 10 + (n - i) * 2, chap: `Chap ${i + 1}` })) }];
    test('au-delà de huit chapitres, l\'anneau regroupe les plus petits sous « Autres (n) », en gris ; les lignes, elles, restent toutes', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, seances(9), { espaces: N(9) });   // 28, 26, … 12 min : 180 min
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      const bulles = await infobulles(anneau(page));
      expect(bulles).toHaveLength(8);
      expect([bulles[0], bulles[6], bulles[7]]).toEqual(['Chap 1 : 16 % · 28 min', 'Chap 7 : 9 % · 16 min', 'Autres (2) : 14 % · 26 min']);
      const l = await partsBloc(ou(page));
      expect(l).toHaveLength(9);
      expect(l.slice(-2)).toEqual(['Chap 8 | 8 % · 14 min', 'Chap 9 | 7 % · 12 min']);
      const c: any = await pastilles(page);
      expect(c['Chap 8']).toBe(c['Chap 9']);
      expect(new Set(Object.values(c)).size, 'sept couleurs différentes et le gris').toBe(8);
    });

    test('au-delà de dix lignes : « Voir les n autres », puis « Voir moins »', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, seances(13), { espaces: N(13) });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await expect(ou(page).locator('.st-sp-row')).toHaveCount(10);
      await ou(page).getByRole('button', { name: 'Voir les 3 autres' }).click();
      await expect(ou(page).locator('.st-sp-row')).toHaveCount(13);
      await ou(page).getByRole('button', { name: 'Voir moins' }).click();
      await expect(ou(page).locator('.st-sp-row')).toHaveCount(10);
    });

    test('un chapitre garde sa couleur du volet, et la même d\'une période à l\'autre @critique', async ({ page, ouvrirAppli }) => {
      const etat: any = etatStats();
      etat.instruments[0].categories[0].color = '#00e676'; etat.instruments[0].categories[1].color = '#ff4081';
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Blues en la', min: 20, chap: 'Improvisation' }] }, { quand: ilYa(20), pas: [{ ex: 'Gamme majeure', min: 50 }, { ex: 'Blues en la', min: 5, chap: 'Improvisation' }] }], { etat });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await pastilles(page)).toEqual({ Technique: 'rgb(0, 230, 118)', Improvisation: 'rgb(255, 64, 129)' });
      await choisirPeriode(page, '7 derniers jours');   // Improvisation seule, donc première : sa couleur ne change pas
      expect(await pastilles(page)).toEqual({ Improvisation: 'rgb(255, 64, 129)' });
    });

    test('deux chapitres de couleurs trop proches se distinguent quand même', async ({ page, ouvrirAppli }) => {
      const etat: any = etatStats();
      etat.instruments[0].categories[0].color = '#00e676'; etat.instruments[0].categories[1].color = '#00e070';
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 30 }, { ex: 'Blues en la', min: 20, chap: 'Improvisation' }] }], { etat });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      const c: any = await pastilles(page);
      const rvb = (t: string) => t.match(/\d+/g)!.map(Number), a = rvb(c.Technique), b = rvb(c.Improvisation);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `${c.Technique} et ${c.Improvisation}`).toBeGreaterThan(60);
    });
  });

  test.describe('par dossier', () => {
    const S = [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 20 }, { ex: 'Croches', min: 10, sous: 'Rythme' }, { ex: 'Blues en la', min: 30, chap: 'Improvisation' }] }];

    test('chaque dossier avec son chapitre en petit ; ce qui est posé directement dans un chapitre est dit @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, S);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await parDossier(page).click();
      await expect(parDossier(page)).toHaveAttribute('aria-pressed', 'true');
      expect(await partsBloc(ou(page))).toEqual(['Improvisation (directement dans le chapitre) | 50 % · 30 min', 'Technique (directement dans le chapitre) | 33 % · 20 min', 'Rythme (Technique) | 17 % · 10 min']);
      expect(await lignesBloc(await deplierPart(ou(page), 'Rythme'))).toEqual(['Croches | 10 min']);
      await expect(anneau(page)).toHaveCount(3);
    });

    test('le choix est gardé quand on change de période ou d\'onglet', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, S);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await parDossier(page).click();
      await choisirPeriode(page, '7 derniers jours');
      await expect(parDossier(page)).toHaveAttribute('aria-pressed', 'true');
      await aller(page, 'Exercices');
      await aller(page, 'Répartition');
      await expect(parDossier(page)).toHaveAttribute('aria-pressed', 'true');
      await parChapitre(page).click();
      expect(await partsBloc(ou(page))).toEqual(['Technique | 50 % · 30 min', 'Improvisation | 50 % · 30 min']);
    });
  });

  test.describe('les plus travaillés', () => {
    test('cinq exercices d\'abord, par temps décroissant, avec le nombre de séances et une barre ; « Voir les n autres » montre la suite @critique', async ({ page, ouvrirAppli }) => {
      const exos = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'];
      const espaces: EspaceDepart[] = [{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: exos }] }];
      const S = exos.map((e, i) => ({ quand: ilYa(i + 1), pas: [{ ex: e, min: 5 + i * 5 }] }));
      S.push({ quand: ilYa(10), pas: [{ ex: 'E1', min: 5 }] });
      await ouvrirStats(page, ouvrirAppli, S, { espaces });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await lignesBloc(section(page, 'Les plus travaillés'))).toEqual(['E7 | 35 min · 1×', 'E6 | 30 min · 1×', 'E5 | 25 min · 1×', 'E4 | 20 min · 1×', 'E3 | 15 min · 1×']);
      expect(await section(page, 'Les plus travaillés').locator('.gs-stat-bar').evaluateAll((els: any[]) => els.map((e) => Math.round(parseFloat(e.style.width))))).toEqual([100, 86, 71, 57, 43]);
      await contenu(page).getByRole('button', { name: 'Voir les 2 autres' }).click();
      await expect(section(page, 'Les plus travaillés').locator('.gs-stat-row')).toHaveCount(7);
    });

    test('un seul exercice de plus que la limite s\'affiche directement (jamais « Voir les 1 autres »)', async ({ page, ouvrirAppli }) => {
      const exos = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'];
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: exos.map((e, i) => ({ ex: e, min: 5 + i })) }], { espaces: [{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: exos }] }] });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await expect(section(page, 'Les plus travaillés').locator('.gs-stat-row')).toHaveCount(6);
      await expect(contenu(page).getByRole('button', { name: /^Voir/ })).toHaveCount(0);
    });

    test('un exercice fait plusieurs fois cumule son temps et affiche « n× »', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }, { quand: ilYa(2), pas: [{ ex: 'Gamme majeure', min: 12 }] }, { quand: ilYa(3), pas: [{ ex: 'Arpèges', min: 15 }] }]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await lignesBloc(section(page, 'Les plus travaillés'))).toEqual(['Gamme majeure | 22 min · 2×', 'Arpèges | 15 min · 1×']);
    });

    test('deux exercices de même titre dans deux chapitres : le chapitre les distingue', async ({ page, ouvrirAppli }) => {
      const espaces: EspaceDepart[] = [{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: ['Gamme'] }, { nom: 'Improvisation', exercices: ['Gamme'] }] }];
      // deux exercices ont le même identifiant dans cet état : on pose donc des identifiants différents dans le journal
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme', min: 10, id: 'ex-gamme-a' }, { ex: 'Gamme', min: 8, chap: 'Improvisation', id: 'ex-gamme-b' }] }], { espaces });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      const l = await lignesBloc(section(page, 'Les plus travaillés'));
      expect(l).toEqual(['Gamme (Technique) | 10 min · 1×', 'Gamme (Improvisation) | 8 min · 1×']);
    });

    test('la liste a la même longueur sur une période courte, et se déplie pareil', async ({ page, ouvrirAppli }) => {
      const exos = Array.from({ length: 16 }, (_, i) => `X${String(i + 1).padStart(2, '0')}`);
      const espaces: EspaceDepart[] = [{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: exos }] }];
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: exos.map((e, i) => ({ ex: e, min: 1 + i })) }], { espaces });
      await ouvrirPage(page);
      await choisirPeriode(page, 'Hier');
      await aller(page, 'Répartition');
      await expect(section(page, 'Les plus travaillés').locator('.gs-stat-row')).toHaveCount(5);
      await contenu(page).getByRole('button', { name: 'Voir les 11 autres' }).click();
      await expect(section(page, 'Les plus travaillés').locator('.gs-stat-row')).toHaveCount(16);
    });
  });

  test.describe('favoris', () => {
    test('un favori travaillé : durée et « il y a » ; un favori pas travaillé sur la période : sa dernière fois, ou « jamais travaillé » @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(1, '07:00'), pas: [{ ex: 'Gamme majeure', min: 20 }] },
        { quand: ilYa(40, '07:00'), pas: [{ ex: 'Arpèges', min: 10 }] },
      ], { favoris: ['Gamme majeure', 'Arpèges', 'Blues en la'] });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      const l = await lignesBloc(section(page, /^Mes favoris/i));
      expect(l).toEqual(['Gamme majeure | 20 min · hier', 'Arpèges | dernière fois il y a 40 j', 'Blues en la | jamais travaillé']);
    });

    test('une séance d\'hier soir est dite « hier » (et non « aujourd\'hui ») le lendemain matin', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1, '18:00'), pas: [{ ex: 'Gamme majeure', min: 20 }] }], { favoris: ['Gamme majeure'] });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await lignesBloc(section(page, /^Mes favoris/i))).toEqual(['Gamme majeure | 20 min · hier']);
    });

    test('sans favori, la section n\'existe pas ; un favori archivé n\'y figure pas', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 20 }] }], { favoris: ['Blues en la'], archives: ['Blues en la'] });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await expect(contenu(page).locator('.gs-stat-title').filter({ hasText: /favoris/i })).toHaveCount(0);
    });

    test('« aujourd\'hui » pour un favori travaillé ce matin', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(0, '08:00'), pas: [{ ex: 'Gamme majeure', min: 20 }] }], { favoris: ['Gamme majeure'] });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await lignesBloc(section(page, /^Mes favoris/i))).toEqual(['Gamme majeure | 20 min · aujourd\'hui']);
    });
  });

  test.describe('pas travaillés sur la période', () => {
    test('ceux qui n\'ont pas servi sur la période, le plus ancien passage d\'abord ; « jamais travaillé » en tête @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [
        { quand: ilYa(1, '07:00'), pas: [{ ex: 'Gamme majeure', min: 20 }] },
        { quand: ilYa(60, '07:00'), pas: [{ ex: 'Arpèges', min: 10 }] },
      ]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await lignesBloc(section(page, 'Pas travaillés sur cette période'))).toEqual(['Croches | jamais travaillé', 'Blues en la | jamais travaillé', 'Arpèges | dernière fois il y a 60 j']);
    });

    test('au-delà de huit : « Voir les n autres » ; les exercices archivés n\'y sont pas', async ({ page, ouvrirAppli }) => {
      const exos = Array.from({ length: 12 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`);
      const espaces: EspaceDepart[] = [{ nom: 'Basse', chapitres: [{ nom: 'Technique', exercices: ['Joué', ...exos] }] }];
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Joué', min: 10 }] }], { espaces, archives: ['S12'] });
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await expect(section(page, 'Pas travaillés sur cette période').locator('.gs-stat-row')).toHaveCount(8);
      await contenu(page).getByRole('button', { name: 'Voir les 3 autres' }).click();   // 11 non archivés − 8 affichés
      await expect(section(page, 'Pas travaillés sur cette période').locator('.gs-stat-row')).toHaveCount(11);
    });

    test('un exercice dans un dossier montre son chemin en info-bulle', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }, { ex: 'Arpèges', min: 10 }, { ex: 'Blues en la', min: 10, chap: 'Improvisation' }] }]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      expect(await lignesBloc(section(page, 'Pas travaillés sur cette période'))).toEqual(['Croches | jamais travaillé']);
      await expect(section(page, 'Pas travaillés sur cette période').locator('.gs-stat-row').first()).toHaveAttribute('title', 'Technique › Rythme');
    });

    test('tous les exercices ont été travaillés : on le dit', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }, { ex: 'Arpèges', min: 10 }, { ex: 'Croches', min: 10, sous: 'Rythme' }, { ex: 'Blues en la', min: 10, chap: 'Improvisation' }] }]);
      await ouvrirPage(page);
      await aller(page, 'Répartition');
      await expect(section(page, 'Pas travaillés sur cette période')).toHaveText('Tous tes exercices ont été travaillés sur cette période.');
    });

    test('sur une période courte la section n\'existe pas', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(0, '08:00'), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await choisirPeriode(page, 'Aujourd\'hui');
      await aller(page, 'Répartition');
      await expect(contenu(page).locator('.gs-stat-title').filter({ hasText: /pas travaillés/i })).toHaveCount(0);
    });
  });

  test.describe('réglage « Quand un exercice change de chapitre »', () => {
    test('trois choix, « me demander » au départ ; le choix est gardé avec les données @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
      await ouvrirPage(page);
      await ouvrirReglages(page);
      const choix = exerciceDeplace(page);
      await expect(choix.locator('option')).toHaveText(['me demander', 'ses anciennes séances restent dans l\'ancien chapitre', 'toutes ses séances passent dans le nouveau']);
      await expect(choix).toHaveValue('ask');
      await choix.selectOption('follow');
      await expect(choix).toHaveValue('follow');
      expect((await reglagesStats(page)).movePolicy).toBe('follow');
      await page.reload();
      await expect(page.locator('#folder-container')).toBeAttached();
      await ouvrirPage(page);
      await ouvrirReglages(page);
      await expect(exerciceDeplace(page)).toHaveValue('follow');
    });
  });
});
