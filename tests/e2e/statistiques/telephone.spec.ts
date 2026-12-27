// MODULE « statistiques » — TÉLÉPHONE (≤ 700 px) : la page s'ouvre par la puce « Stats », à côté de « Favoris » ; période sur toute la largeur entre ses flèches, trois onglets, contenu dans la page ;
// le clic droit devient un APPUI LONG (point de tempo, menu d'un exercice), un toucher suffit sur les points et les barres. Les commandes font au moins 36 px de haut.
import { test, expect } from '../support/fixtures';
import { appuiLong, auTelephone, menuContextuel } from '../bibliotheque/aide-bibliotheque';
import { appuiLongSurBouton, apres, avant, defilementFini, entreeStats, ouvrirReglages, aller, barres, bascule, carte, choisirPeriode, contenu, detailBarre, entreeCarte, ecran, filtre, ilYa, message, ongletStats, ouvrirPage, ouvrirStats, periode, points, valeurTuile } from './aide-statistiques';

/** Cinq séances de la gamme (tempo qui monte) il y a 3 à 10 jours, plus un autre exercice. */
const DONNEES = () => [[10, 80], [8, 100], [6, 90], [4, 95], [3, 95]].map(([j, b]) => ({ quand: ilYa(j, '07:00'), pas: [{ ex: 'Gamme majeure', min: 6, bpm: b }] }))
  .concat([{ quand: ilYa(2, '07:00'), pas: [{ ex: 'Arpèges', min: 6 }] } as any]);
const sansDebordement = (page: any) => expect.poll(() => ecran(page).evaluate((e: any) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= window.innerWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

test.describe('Statistiques : téléphone @statistiques @mobile', () => {
  test('la puce « Stats » ouvre la page ; sans défilement horizontal, période et onglets en vue dès l\'ouverture @critique', async ({ page, ouvrirAppli }) => {
    expect(auTelephone(page)).toBe(true);
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await expect(entreeStats(page)).toHaveText('Stats');
    await ouvrirPage(page);
    const v = page.viewportSize()!;
    await sansDebordement(page);
    for (const o of ['Vue d\'ensemble', 'Répartition', 'Exercices'] as const) {
      const t = (await ongletStats(page, o).boundingBox())!;
      expect(t.x, `${o} : bord gauche`).toBeGreaterThanOrEqual(0);
      expect(t.x + t.width, `${o} : bord droit`).toBeLessThanOrEqual(v.width);
      await expect(ongletStats(page, o)).toBeInViewport();
    }
    await expect(periode(page)).toBeInViewport();
    await expect(valeurTuile(page, 'Temps de pratique')).toBeInViewport();   // le chiffre qui compte se voit sans défiler
  });

  test('chaque onglet tient dans la largeur de l\'écran (contenu compris) @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    for (const o of ['Vue d\'ensemble', 'Répartition', 'Exercices'] as const) {
      await aller(page, o);
      await sansDebordement(page);
      await expect.poll(() => contenu(page).evaluate((e) => e.scrollWidth <= e.clientWidth + 1), { message: `${o} : le contenu ne déborde pas` }).toBe(true);
    }
  });

  test('la période se change avec la liste ou les flèches ; les chiffres suivent', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    await expect(valeurTuile(page, 'Séances')).toHaveText('6');
    await choisirPeriode(page, 'Hier');
    await expect(contenu(page)).toContainText('Aucune séance sur cette période');
    await avant(page).tap();                                              // avant-hier
    await expect(valeurTuile(page, 'Séances')).toHaveText('1');
    await apres(page).tap();
    await expect(contenu(page)).toContainText('Aucune séance sur cette période');
    await choisirPeriode(page, '7 derniers jours');
    await expect(valeurTuile(page, 'Séances')).toHaveText('4');   // il y a 6, 4, 3 et 2 jours
  });

  test('toucher une barre du graphique ouvre le détail, ✕ le ferme', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    await barres(page).last().evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await barres(page).last().click();
    await expect(detailBarre(page)).toBeVisible();
    await expect(detailBarre(page).locator('.st-pick-sum')).toHaveText('6 min · 1 séance · 1 exercice');
    await defilementFini(page);
    await detailBarre(page).getByRole('button', { name: 'Fermer le détail' }).click();
    await expect(detailBarre(page)).toBeHidden();
  });

  test('les deux vues, le filtre et le tri de l\'onglet Exercices se manient au doigt', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES(), { sansObjectif: ['Arpèges'] });
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await expect(carte(page, 'Gamme majeure')).toBeVisible();
    await bascule(page, 'Durées').click();
    await expect(carte(page, 'Arpèges')).toBeVisible();
    await filtre(page, 'À surveiller').click();
    await expect(contenu(page).locator('.gs-empty')).toHaveText('Aucun exercice à surveiller sur cette période.');
    await filtre(page, 'Tous').click();
    await entreeCarte(carte(page, 'Arpèges')).click();
    await expect(carte(page, 'Arpèges').locator('svg.st-dur')).toBeVisible();
    await sansDebordement(page);
  });

  test('appui long (ou simple toucher) sur un point de la courbe : le menu ; retirer le point puis « Annuler » @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await entreeCarte(carte(page, 'Gamme majeure')).click();
    const c = carte(page, 'Gamme majeure');
    await expect(points(c)).toHaveCount(5);
    await appuiLong(page, points(c).nth(1));
    const menu = page.locator('.st-pt-ctx');
    await expect(menu).toBeVisible();
    await expect(menu.locator('.ctx-title')).toHaveText('18/11/26 07:00 · 100 BPM');
    const v = page.viewportSize()!, m = (await menu.boundingBox())!;
    expect(m.x).toBeGreaterThanOrEqual(0);
    expect(m.x + m.width).toBeLessThanOrEqual(v.width);
    await menu.getByRole('button', { name: 'Retirer ce point des statistiques' }).click();
    await expect(points(carte(page, 'Gamme majeure'))).toHaveCount(4);
    await message(page, 'retiré des statistiques').getByRole('button', { name: 'Annuler' }).click();
    await expect(points(carte(page, 'Gamme majeure'))).toHaveCount(5);
    await points(carte(page, 'Gamme majeure')).nth(1).tap();
    await expect(menu.getByRole('button')).toHaveText(['Corriger cette séance…', 'Retirer ce point des statistiques']);
    await page.keyboard.press('Escape');
  });

  test('appui long sur une carte d\'exercice : le menu de l\'exercice', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await appuiLongSurBouton(page, entreeCarte(carte(page, 'Gamme majeure')));
    await expect(menuContextuel(page).getByRole('button', { name: 'Ouvrir dans son dossier' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('les commandes tactiles font au moins 36 px de haut (icônes, période, onglets, vues, filtres, tri, réglages)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    const petits: string[] = [];
    const mesurer = async (nom: string, l: any) => { const n = await l.count(); expect(n, nom).toBeGreaterThan(0); for (let i = 0; i < n; i++) { const b = await l.nth(i).boundingBox(); if (b && (b.width < 34 || b.height < 36)) petits.push(`${nom} ${Math.round(b.width)}×${Math.round(b.height)}`); } };
    await mesurer('icône', ecran(page).locator('.st-head button'));
    await mesurer('onglet', ecran(page).getByRole('tab'));
    await mesurer('flèche', ecran(page).locator('.st-step'));
    await mesurer('période', periode(page));
    await mesurer('à retenir', contenu(page).locator('.st-hl'));
    await aller(page, 'Répartition');
    await mesurer('bascule', contenu(page).locator('.st-seg button'));
    await mesurer('chapitre', contenu(page).locator('.st-sp-row'));
    await aller(page, 'Exercices');
    await mesurer('vue', contenu(page).locator('.st-ex-mode-btn'));
    await mesurer('filtre', contenu(page).locator('.st-ex-chips .cal-pick-chip'));
    await mesurer('tri', triListe(page));
    expect(petits).toEqual([]);
    await ouvrirReglages(page);
    await sansDebordement(page);
  });

  test('la zone sensible d\'un point de la courbe de tempo fait au moins 24 px', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await entreeCarte(carte(page, 'Gamme majeure')).click();
    const b = (await carte(page, 'Gamme majeure').locator('g.st-pt circle.st-hit').first().boundingBox())!;
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(24);
  });

  test('le téléphone couché : la page tient aussi en largeur', async ({ page, ouvrirAppli }) => {
    const v = page.viewportSize()!;
    await ouvrirStats(page, ouvrirAppli, DONNEES());
    await ouvrirPage(page);
    await page.setViewportSize({ width: Math.max(v.width, v.height), height: Math.min(v.width, v.height) });
    await sansDebordement(page);
    await expect(barres(page).last()).toBeVisible();
    // le graphique s'est refait à la nouvelle largeur
    await expect.poll(() => contenu(page).locator('.st-card:has(svg.st-bars)').evaluate((c: any) => c.querySelector('.st-chartbox').getBoundingClientRect().width / c.clientWidth)).toBeGreaterThan(0.85);
  });
});

const triListe = (page: any) => contenu(page).getByRole('combobox', { name: 'Trier' });
