// MODULE « statistiques » — OUVRIR ET QUITTER la page, onglets, état vide. Depuis la v311 les statistiques sont une page de l'appli : ligne « Statistiques » du volet de gauche, juste sous « Favoris »
// (puce « Stats » au téléphone) ; l'icône de l'écran « Session guidée » et celles du Calendrier et de l'Historique y mènent aussi. On la quitte comme n'importe quel chapitre, en allant ailleurs.
// Sans séance : un message par onglet. Seules les séances de l'espace actif comptent.
import { test, expect } from '../support/fixtures';
import { aller, choisirPeriode, contenu, dates, ecran, entreeStats, ilYa, ongletStats, ouvrirPage, ouvrirStats, periode, boutonStats, tuile, tuiles, valeurTuile } from './aide-statistiques';
import { ouvrirSessions } from '../session/aide-session';
import { auTelephone, entreeFavoris, ligneDepart, ouvrirChapitre } from '../bibliotheque/aide-bibliotheque';

const UNE_SEANCE = [{ quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] }];

test.describe('Statistiques : ouvrir, quitter, onglets @statistiques', () => {
  test('l\'entrée du volet (la puce au téléphone), à côté de « Favoris », ouvre la page : titre, 28 jours, trois onglets, « Vue d\'ensemble » d\'abord @critique', async ({ page, ouvrirAppli, garde }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await expect(entreeStats(page)).toHaveCount(1);
    await expect(entreeStats(page)).toHaveText(auTelephone(page) ? 'Stats' : 'Statistiques');
    const f = (await entreeFavoris(page).boundingBox())!, s = (await entreeStats(page).boundingBox())!;
    if (auTelephone(page)) expect(s.x, 'juste après « Favoris »').toBeGreaterThanOrEqual(f.x + f.width);
    else expect(Math.round(s.y - f.y - f.height), 'juste sous « Favoris »').toBeLessThanOrEqual(8);
    await ouvrirPage(page);
    await expect(entreeStats(page)).toHaveClass(/selected|active/);
    await expect(ecran(page).getByRole('heading', { name: 'Statistiques' })).toBeVisible();
    await expect(periode(page)).toHaveValue('28');
    await expect(periode(page).locator('option')).toHaveText(['Aujourd\'hui', 'Hier', '3 derniers jours', 'Un jour précis…', '7 derniers jours', '28 derniers jours', '90 derniers jours', 'Ce mois', 'Mois dernier', 'Cette année', 'Année dernière', 'Tout']);
    await expect(dates(page)).toHaveText('25 – 26 nov. 2026');   // du premier jour du journal à aujourd'hui
    await expect(ecran(page).getByRole('tab')).toHaveText(['Vue d\'ensemble', 'Répartition', 'Exercices']);
    await expect(ongletStats(page, 'Vue d\'ensemble')).toHaveAttribute('aria-selected', 'true');
    for (const autre of ['Répartition', 'Exercices'] as const) await expect(ongletStats(page, autre)).toHaveAttribute('aria-selected', 'false');
    await expect(tuile(page, 'Temps de pratique')).toBeVisible();
    expect(garde.bloquees).toEqual([]);
  });

  test('l\'icône de l\'écran « Session guidée » mène à la même page @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await ouvrirSessions(page);
    await expect(boutonStats(page)).toHaveAttribute('title', 'Statistiques d\'entraînement');
    await boutonStats(page).click();
    await expect(ecran(page)).toBeVisible();
    await expect(entreeStats(page)).toHaveClass(/selected|active/);
  });

  test('l\'entrée s\'ouvre au clavier (Entrée)', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await entreeStats(page).focus();
    await page.keyboard.press('Enter');
    await expect(ecran(page)).toBeVisible();
  });

  test('chaque onglet affiche son contenu et un seul est actif à la fois @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await ouvrirPage(page);
    const titres = { Répartition: /Les plus travaillés/, Exercices: /Exercices avec objectif tempo/, 'Vue d\'ensemble': /Temps de pratique.*Jour par jour.*Régularité/ } as const;
    for (const [onglet, attendu] of Object.entries(titres) as Array<[keyof typeof titres, RegExp]>) {
      await aller(page, onglet);
      await expect(contenu(page)).toContainText(attendu);
      await expect(ecran(page).locator('.st-tab.active')).toHaveCount(1);
      await expect(ecran(page).locator('.st-tab.active')).toHaveText(new RegExp(`^${onglet}`));
    }
  });

  test('aller dans un chapitre quitte la page ; y revenir retrouve l\'onglet et la période @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await ouvrirPage(page);
    await aller(page, 'Répartition');
    await choisirPeriode(page, '7 derniers jours');
    await ouvrirChapitre(page, 'Technique');
    await expect(ecran(page)).toHaveCount(0);
    await expect(entreeStats(page)).not.toHaveClass(/selected|active/);
    await expect(ligneDepart(page, 'Gamme majeure')).toBeVisible();
    await entreeStats(page).click();
    await expect(ecran(page)).toBeVisible();
    await expect(periode(page)).toHaveValue('7');
    await expect(ongletStats(page, 'Répartition')).toHaveAttribute('aria-selected', 'true');
  });

  test('au rechargement l\'appli rouvre la bibliothèque ; la page repart sur 28 jours et « Vue d\'ensemble »', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await ouvrirPage(page);
    await aller(page, 'Exercices');
    await choisirPeriode(page, 'Tout');
    await page.reload();
    await expect(page.locator('#folder-container')).toBeAttached();
    await expect(ecran(page)).toHaveCount(0);
    await ouvrirPage(page);
    await expect(periode(page)).toHaveValue('28');
    await expect(ongletStats(page, 'Vue d\'ensemble')).toHaveAttribute('aria-selected', 'true');
  });

  test('chercher un exercice depuis la page affiche les résultats ; vider la recherche ramène aux statistiques', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await ouvrirPage(page);
    await page.getByRole('button', { name: /^Rechercher/ }).first().click();
    const champ = page.getByPlaceholder(/^Rechercher un exercice/);
    await champ.fill('arp');
    await expect(ecran(page)).toHaveCount(0);
    await expect(ligneDepart(page, 'Arpèges')).toBeVisible();
    await champ.fill('');
    await expect(ecran(page)).toBeVisible();
  });

  test('les icônes du titre mènent au Calendrier et à l\'Historique, qui proposent à leur tour les Statistiques', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, UNE_SEANCE);
    await ouvrirPage(page);
    await expect(ecran(page).locator('.st-head button')).toHaveCount(3);   // Calendrier, Historique, Réglages
    await ecran(page).getByRole('button', { name: 'Historique', exact: true }).click();
    const historique = page.locator('.gs-history-panel');
    await expect(historique).toContainText('Historique des sessions');
    await historique.getByRole('button', { name: 'Statistiques', exact: true }).click();
    await expect(historique).toBeHidden();
    await expect(ecran(page)).toBeVisible();
    await ecran(page).getByRole('button', { name: 'Calendrier', exact: true }).click();
    const calendrier = page.locator('.backups-panel').filter({ hasText: /Calendrier/ }).first();
    await expect(calendrier).toBeVisible();
    await calendrier.getByRole('button', { name: 'Statistiques', exact: true }).click();
    await expect(calendrier).toBeHidden();
    await expect(ecran(page)).toBeVisible();
  });

  test('aucune séance : chaque onglet le dit, sans rangée de zéros ; on peut saisir une séance déjà faite @critique', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, []);
    await ouvrirPage(page);
    await expect(contenu(page)).toContainText('Pas encore de séance enregistrée');
    await expect(contenu(page)).toContainText('Les statistiques se remplissent au fil des séances que tu enregistres (10 min minimum).');
    await expect(contenu(page).getByRole('button', { name: '＋ Ajouter une séance déjà faite' })).toBeVisible();
    await expect(tuiles(page)).toHaveCount(0);
    await expect(contenu(page).locator('svg.st-bars')).toHaveCount(0);
    await expect(contenu(page).locator('svg.st-heat')).toHaveCount(0);
    await expect(ecran(page).locator('.st-step:not([disabled])')).toHaveCount(0);   // rien à remonter
    await aller(page, 'Répartition');
    await expect(contenu(page)).toContainText('Rien à répartir sur cette période.');
    await expect(contenu(page).locator('svg.st-pie')).toHaveCount(0);
    await aller(page, 'Exercices');
    await expect(contenu(page)).toHaveText(/Aucun exercice travaillé sur cette période\./);
    await expect(contenu(page).locator('.st-ex')).toHaveCount(0);
  });

  test('sans séance sur la période choisie mais avec un journal : on le dit, et « Tout » retrouve les séances', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(40), pas: [{ ex: 'Arpèges', min: 6 }] }]);
    await ouvrirPage(page);
    await expect(tuiles(page)).toHaveCount(0);
    await expect(contenu(page)).toContainText('Aucune séance sur cette période');
    await choisirPeriode(page, 'Tout');
    await expect(valeurTuile(page, 'Séances')).toHaveText('1');
    await expect(contenu(page)).not.toContainText('Aucune séance sur cette période');
  });

  test('seules les séances de l\'espace actif comptent', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [
      { quand: ilYa(1), pas: [{ ex: 'Gamme majeure', min: 10 }] },
      { quand: ilYa(2), espace: 'esp-autre', pas: [{ ex: 'Accord de do', min: 30 }] },
    ]);
    await ouvrirPage(page);
    await expect(valeurTuile(page, 'Séances')).toHaveText('1');
    await expect(valeurTuile(page, 'Temps de pratique')).toHaveText('10 min');
    await aller(page, 'Exercices');
    await expect(contenu(page)).not.toContainText('Accord de do');
  });

  test('une séance sans espace noté (ancien journal) compte pour l\'espace actif', async ({ page, ouvrirAppli }) => {
    await ouvrirStats(page, ouvrirAppli, [{ quand: ilYa(1), espace: '', pas: [{ ex: 'Gamme majeure', min: 10 }] }]);
    await ouvrirPage(page);
    await expect(valeurTuile(page, 'Séances')).toHaveText('1');
    await expect(tuile(page, 'Temps de pratique')).toBeVisible();
  });
});
