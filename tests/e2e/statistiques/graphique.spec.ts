// MODULE « statistiques » — GRAPHIQUE DU TEMPS DE PRATIQUE (vue d'ensemble) : barres SVG, une par jour (période de 35 jours ou moins), par semaine (jusqu'à 400 jours) ou par mois ; le tracé montre TOUT
// l'historique compté (du premier jour à aujourd'hui) et défile sous un axe fixe ; la période choisie est soulignée (bande), le reste estompé ; pointillé = moyenne de la période, écrite à droite du titre ;
// info-bulle au survol ; toucher une barre ouvre le détail (séances corrigeables, exercices, tempo, part de chaque chapitre). Horloge figée au 26/11/2026 10:00.
import { test, expect } from '../support/fixtures';
import { barres, defilementFini, choisirPeriode, contenu, deplierPart, detailBarre, ecran, ilYa, infobulle, infobulles, ouvrirPage, ouvrirStats, ongletStats, partsBloc, lignesBloc } from './aide-statistiques';

const seance = (quand: string, min: number, ex = 'Gamme majeure') => ({ quand, pas: [{ ex, min }] });
const titreGraphique = (page: any) => contenu(page).locator('.st-card:has(svg.st-bars) .gs-stat-title');
const defile = (page: any) => contenu(page).locator('.st-scroller:has(svg.st-bars)');
const caleADroite = (page: any) => expect.poll(() => defile(page).evaluate((e: any) => e.scrollLeft + e.clientWidth >= e.scrollWidth - 2), { message: 'le tracé est calé à droite (dates récentes en vue)' }).toBe(true);
const graphique = (page: any) => contenu(page).locator('svg.st-bars');

test.describe('Statistiques : graphique du temps de pratique @statistiques', () => {
  test('une barre par jour pratiqué, avec son info-bulle (date, durée, nombre de séances) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(0, '08:00'), 10), seance(ilYa(1, '18:00'), 15), seance(ilYa(1, '20:00'), 7), seance(ilYa(10), 20)]);
    await ouvrirPage(page);
    await expect(graphique(page)).toHaveAttribute('aria-label', /Temps de pratique par jour/);
    await expect(barres(page)).toHaveCount(3);
    await expect(titreGraphique(page)).toContainText('Jour par jour');
    expect(await infobulles(barres(page))).toEqual(['16/11 : 20 min · 1 séance', '25/11 : 22 min · 2 séances', '26/11 : 10 min · 1 séance']);
  });

  test('au survol, l\'info-bulle suit la souris sur toute la colonne, même vide ; elle disparaît en sortant @ordinateur', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 15), seance(ilYa(5), 20)]);
    await ouvrirPage(page);
    const bulle = page.locator('.st-tip');
    await graphique(page).hover({ position: { x: 22, y: 20 } });              // au-dessus de la première barre
    await expect(bulle).toHaveText('21/11 : 20 min · 1 séance');
    await graphique(page).hover({ position: { x: 44 * 2 + 22, y: 60 } });     // un jour sans séance
    await expect(bulle).toHaveText('23/11 : rien');
    await ecran(page).getByRole('heading', { name: 'Statistiques' }).hover();
    await expect(bulle).toBeHidden();
  });

  test('la hauteur des barres suit la durée ; la date du jour est en gras ; l\'axe est en minutes', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(0, '08:00'), 10), seance(ilYa(2), 20)]);
    await ouvrirPage(page);
    const hauteurs = await barres(page).evaluateAll((els) => els.map((e) => (e as SVGGraphicsElement).getBBox().height));
    expect(hauteurs[1]).toBeGreaterThan(0);
    expect(hauteurs[0] / hauteurs[1]).toBeCloseTo(2, 0);     // 20 min contre 10 min
    await expect(graphique(page).locator('text.st-axis-strong')).toHaveText(['26/11']);
    const axe = await contenu(page).locator('.st-chartbox:has(svg.st-bars) svg.st-yaxis text').allTextContents();
    expect(axe).toEqual(['0 min', '5 min', '10 min', '15 min', '20 min']);
  });

  test('l\'axe passe en heures dès 3 h dans une même barre', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 200)]);
    await ouvrirPage(page);
    const axe = await contenu(page).locator('.st-chartbox:has(svg.st-bars) svg.st-yaxis text').allTextContents();
    expect(axe).toEqual(['0 h', '1 h', '2 h', '3 h', '4 h']);   // 3 h 20 → l'axe s'arrête juste au-dessus
    expect(await infobulle(barres(page).first())).toContain('3 h 20');
  });

  test('la moyenne de la période est écrite en légende ; un trait pointillé la dessine', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 30), seance(ilYa(3), 30)]);
    await ouvrirPage(page);
    await choisirPeriode(page, '7 derniers jours');
    await expect(titreGraphique(page).locator('.st-side')).toHaveText('moyenne : 15 min par jour');   // 60 min sur 4 jours : la période commence au premier jour du journal (il y a 3 jours)
    await expect(contenu(page).locator('line.st-avg')).toHaveCount(1);
  });

  test('par jour jusqu\'à 35 jours, par semaine au-delà, par mois sur plus d\'un an', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(60), 20), seance(ilYa(450), 30)]);
    await ouvrirPage(page);
    await choisirPeriode(page, '7 derniers jours');
    await expect(graphique(page)).toHaveAttribute('aria-label', /par jour/);
    await choisirPeriode(page, 'Tout');
    await expect(graphique(page)).toHaveAttribute('aria-label', /Temps de pratique par mois/);
    expect((await infobulles(barres(page))).slice(0, 2)).toEqual(['sept. 25 : 30 min · 1 séance', 'sept. 26 : 20 min · 1 séance']);
    await expect(titreGraphique(page)).toContainText('Mois par mois');
  });

  test('sur une année : une barre par semaine (« semaine du lundi »)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(2), 15), seance(ilYa(60), 20)]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Cette année');
    await expect(graphique(page)).toHaveAttribute('aria-label', /par semaine/);
    expect(await infobulle(barres(page).nth(1))).toBe('semaine du 23/11 : 25 min · 2 séances');   // 24 et 25/11 : semaine du lundi 23/11
    await expect(titreGraphique(page)).toContainText('Semaine par semaine');
  });

  test('la période choisie est soulignée, le reste de l\'historique estompé @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(20), 20)]);
    await ouvrirPage(page);
    await choisirPeriode(page, '7 derniers jours');
    await expect(contenu(page).locator('rect.st-band')).toHaveCount(1);
    await expect(barres(page).first()).toHaveClass(/st-bar-out/);      // il y a 20 jours : hors de la période
    await expect(barres(page).last()).not.toHaveClass(/st-bar-out/);
    await choisirPeriode(page, 'Tout');
    await expect(contenu(page).locator('rect.st-band')).toHaveCount(0);   // toute la période = rien à souligner
    await expect(contenu(page).locator('.st-bar-out')).toHaveCount(0);
  });

  test('un historique plus long que la page défile sous l\'axe ; à l\'ouverture, les dates les plus récentes sont en vue @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(120), 20)]);
    await ouvrirPage(page);
    await expect.poll(() => defile(page).evaluate((e: any) => e.scrollWidth > e.clientWidth)).toBe(true);
    await caleADroite(page);
    await choisirPeriode(page, '7 derniers jours');
    await caleADroite(page);
    await choisirPeriode(page, '28 derniers jours');
    await caleADroite(page);
    // une seule paire de flèches sur la page : celles de la période (celles du tracé, en double, ont disparu en v311)
    await expect(ecran(page).getByRole('button').filter({ hasText: /^[‹›]$/ })).toHaveCount(2);
  });

  test('la position du tracé est gardée quand la page se redessine (changer d\'onglet et revenir)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(120), 20)]);
    await ouvrirPage(page);
    await caleADroite(page);
    await defile(page).evaluate((e: any) => { e.scrollLeft = 200; });
    await expect.poll(() => defile(page).evaluate((e: any) => e.scrollLeft)).toBe(200);
    // le défilement est noté à l'événement « scroll », qui suit l'image : on le laisse partir avant de changer d'onglet
    await page.evaluate(() => new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(fin))));
    await ongletStats(page, 'Répartition').click();
    await ongletStats(page, 'Vue d\'ensemble').click();
    await expect.poll(() => defile(page).evaluate((e: any) => e.scrollLeft)).toBe(200);
  });

  test('une période plus ancienne amène le tracé dessus (« Mois dernier »)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance('2026-10-15 18:00', 12), seance(ilYa(120), 20)]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Mois dernier');
    await expect.poll(() => defile(page).evaluate((e: any) => { const b = e.querySelector('rect.st-band').getBoundingClientRect(), v = e.getBoundingClientRect(); return b.right > v.left && b.right <= v.right + 1; }), { message: 'la fin d\'octobre est en vue' }).toBe(true);
  });

  test('un historique court tient dans la page, sans défilement', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(5), 10)]);
    await ouvrirPage(page);
    await expect(barres(page)).toHaveCount(2);
    expect(await defile(page).evaluate((e: any) => e.scrollWidth <= e.clientWidth)).toBe(true);
  });

  test('au clavier : les flèches choisissent une barre, date après date', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(0, '08:00'), 10), seance(ilYa(1), 15)]);
    await ouvrirPage(page);
    await expect(barres(page)).toHaveCount(2);
    await defile(page).focus();
    await page.keyboard.press('ArrowLeft');   // la première flèche choisit la dernière date de la période
    await expect(detailBarre(page).locator('.st-pick-head strong')).toHaveText('Jeudi 26 novembre 2026');
    await page.keyboard.press('ArrowLeft');
    await expect(detailBarre(page).locator('.st-pick-head strong')).toHaveText('Mercredi 25 novembre 2026');
    await page.keyboard.press('ArrowRight');
    await expect(detailBarre(page).locator('.st-pick-head strong')).toHaveText('Jeudi 26 novembre 2026');
  });

  test('l\'axe des dates est lisible (étiquettes jour/mois espacées)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(1), 10), seance(ilYa(20), 20)]);
    await ouvrirPage(page);
    const etiquettes = await graphique(page).locator('text.st-axis').allTextContents();
    expect(etiquettes.length).toBeGreaterThan(2);
    for (const e of etiquettes) expect(e).toMatch(/^\d{1,2}\/\d{1,2}$/);
    expect(etiquettes.at(-1)).toMatch(/^\d{1,2}\/11$/);
  });

  test.describe('toucher une barre', () => {
    const DONNEES = [
      { quand: ilYa(1, '18:00'), nom: 'Routine', pas: [{ ex: 'Gamme majeure', min: 10, bpm: [80, 90] as [number, number] }, { ex: 'Croches', min: 5, sous: 'Rythme' }] },
      { quand: ilYa(1, '20:00'), nom: 'Soir', pas: [{ ex: 'Croches', min: 7, sous: 'Rythme' }] },
      seance(ilYa(5), 20, 'Arpèges'),
    ];

    test('ouvre le détail du jour : séances, exercices avec tempo, répartition par chapitre @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES);
      await ouvrirPage(page);
      await expect(detailBarre(page)).toBeHidden();
      await barres(page).nth(1).click();
      const d = detailBarre(page);
      await expect(d).toBeVisible();
      await expect(d.locator('.st-pick-head strong')).toHaveText('Mercredi 25 novembre 2026');
      await expect(d.locator('.st-pick-sum')).toHaveText('22 min · 2 séances · 2 exercices');
      expect(await lignesBloc(d.locator('.gs-stat-block').first())).toEqual([
        '18:00 · Routine | 15 min', 'Gamme majeure | 10 min · 80 → 90 BPM', 'Croches | 5 min', '20:00 · Soir | 7 min', 'Croches | 7 min',
      ]);
    });

    test('le détail précise le chemin de chaque exercice et la répartition par chapitre et dossier', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES);
      await ouvrirPage(page);
      await barres(page).nth(1).click();
      const d = detailBarre(page);
      await expect(d.locator('.st-tree-path').filter({ hasText: 'Technique › Rythme' })).toHaveCount(2);
      await expect(d.locator('.st-tree-path').filter({ hasText: /^Technique$/ })).toHaveCount(1);
      const parts = d.locator('.gs-stat-block').last();
      expect(await partsBloc(parts)).toEqual(['Technique | 100 % · 22 min']);
      expect(await lignesBloc(await deplierPart(parts, 'Technique'))).toEqual(['Gamme majeure | 10 min', 'Rythme | 55 % · 12 min', 'Croches | 12 min · 2×']);
    });

    test('la barre touchée est marquée ; ✕ ferme le détail ; toucher la même barre aussi ; une autre barre le remplace @critique', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES);
      await ouvrirPage(page);
      await barres(page).nth(1).click();
      await expect(contenu(page).locator('rect.st-col-sel')).toHaveAttribute('visibility', 'visible');
      await defilementFini(page);
      await detailBarre(page).getByRole('button', { name: 'Fermer le détail' }).click();
      await expect(detailBarre(page)).toBeHidden();
      await expect(contenu(page).locator('rect.st-col-sel')).toHaveAttribute('visibility', 'hidden');
      await barres(page).nth(1).click();
      await expect(detailBarre(page)).toBeVisible();
      await barres(page).nth(1).click();
      await expect(detailBarre(page)).toBeHidden();
      await barres(page).nth(1).click();
      await barres(page).nth(0).click();
      await expect(detailBarre(page).locator('.st-pick-head strong')).toHaveText('Samedi 21 novembre 2026');
      await expect(detailBarre(page).locator('.st-pick-sum')).toHaveText('20 min · 1 séance · 1 exercice');
    });

    test('toucher une zone sans séance dit « Aucune séance » et propose d\'en ajouter une à cette date', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES);
      await ouvrirPage(page);
      await expect(barres(page).first()).toBeVisible();   // le graphique est en place
      await graphique(page).click({ position: { x: 44 * 2 + 22, y: 60 } });   // 3ᵉ colonne (colonnes de 44 px) = il y a 3 jours : aucune séance ce jour-là (position relative au tracé, calculée au moment du clic)
      await expect(detailBarre(page).locator('.st-pick-head strong')).toHaveText('Lundi 23 novembre 2026');
      await expect(detailBarre(page).locator('.st-pick-sum')).toHaveText('Aucune séance');
      await detailBarre(page).getByRole('button', { name: '＋ Ajouter une séance faite ce jour-là' }).click();
      await expect(page.locator('.gs-save-run-panel:visible input[type=date]')).toHaveValue('2026-11-23');
    });

    test('le détail reste ouvert quand on change d\'onglet puis qu\'on revient', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES);
      await ouvrirPage(page);
      await barres(page).nth(1).click();
      await expect(detailBarre(page)).toBeVisible();
      await ongletStats(page, 'Répartition').click();
      await ongletStats(page, 'Vue d\'ensemble').click();
      await expect(detailBarre(page)).toBeVisible();
      await expect(detailBarre(page).locator('.st-pick-head strong')).toHaveText('Mercredi 25 novembre 2026');
    });

    test('au clic droit sur un exercice du détail : le menu de l\'exercice', async ({ page, ouvrirAppli }) => {
      await ouvrirStats(page, ouvrirAppli, DONNEES);
      await ouvrirPage(page);
      await barres(page).nth(1).click();
      await detailBarre(page).locator('.st-tree-ex').filter({ hasText: 'Gamme majeure' }).first().click({ button: 'right' });
      await expect(page.getByRole('menu')).toContainText('Ouvrir dans son dossier');
      await page.keyboard.press('Escape');
    });
  });

  test('« Aujourd\'hui » et « Hier » n\'ont pas de graphique ; « 3 derniers jours » en a un', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [seance(ilYa(0, '08:00'), 10), seance(ilYa(1), 10)]);
    await ouvrirPage(page);
    await choisirPeriode(page, 'Aujourd\'hui');
    await expect(graphique(page)).toHaveCount(0);
    await choisirPeriode(page, 'Hier');
    await expect(graphique(page)).toHaveCount(0);
    await choisirPeriode(page, '3 derniers jours');
    await expect(graphique(page)).toHaveCount(1);
  });
});
